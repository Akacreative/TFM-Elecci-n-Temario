import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  Timestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  linkWithPopup,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  waitForFirebaseUser,
} from './firebase';
import type {
  IdeaItem,
  DecisionProgress,
  MemberDecision,
  DecisionMode,
  FavoriteLimit,
  MemberId,
  MemberPreselection,
  MemberVote,
  PreselectionStatus,
  PreselectionsState,
  VotesState,
  Weights,
} from './types';
import { CRITERIA_ORDER, MEMBER_IDS } from './utils/scoring';

export interface MemberSession {
  userId: string;
  memberId: MemberId;
}

export interface SharedWorkspace {
  ideas: IdeaItem[];
  weights: Weights;
  useZScore: boolean;
  g: number;
  gUpdatedBy: MemberId | null;
  gUpdatedAt: string | null;
  rescuedIdeas: Record<string, MemberId>;
}

export function createEmptyPreselections(): PreselectionsState {
  return { A: {}, B: {}, C: {} };
}

export function createEmptyMemberDecision(): MemberDecision {
  return {
    started: false,
    favorites: [],
    favoriteLimit: 3,
    decisionMode: 'direct',
    vetoes: {},
    scores: {},
    phaseOneConfirmed: false,
    confirmed: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIdeaItem(value: unknown): value is IdeaItem {
  if (!isRecord(value)) return false;
  const roleSplit = value.roleSplit;
  if (!isRecord(roleSplit)) return false;
  const requiredStrings = [
    'id',
    'code',
    'title',
    'academicTitle',
    'sector',
    'dataset',
    'datasetNotes',
    'dataRiskReason',
    'hypothesis',
    'stack',
    'kpi',
    'limitations',
    'planB',
  ];
  return (
    requiredStrings.every((key) => typeof value[key] === 'string') &&
    ['comparativa_14', 'pdf_10_ideas', 'propuesta_equipo'].includes(
      String(value.origin)
    ) &&
    ['verde', 'ambar', 'rojo'].includes(String(value.dataRisk)) &&
    ['A', 'B', 'C'].every((key) => typeof roleSplit[key] === 'string')
  );
}

function isValidWeight(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function decodeWeights(value: unknown): Weights {
  if (!isRecord(value)) {
    throw new Error('Firestore contiene ponderaciones con formato no válido.');
  }
  const interes = value.interes;
  const negocio = value.negocio;
  const datos = value.datos;
  const defensa = value.defensa;
  const tiempo = value.tiempo;
  if (
    Object.keys(value).length !== 5 ||
    !isValidWeight(interes) ||
    !isValidWeight(negocio) ||
    !isValidWeight(datos) ||
    !isValidWeight(defensa) ||
    !isValidWeight(tiempo) ||
    interes + negocio + datos + defensa + tiempo <= 0
  ) {
    throw new Error('Firestore contiene ponderaciones no válidas.');
  }
  return { interes, negocio, datos, defensa, tiempo };
}

function decodeSharedWorkspace(value: unknown): SharedWorkspace {
  if (
    !isRecord(value) ||
    !Array.isArray(value.ideas) ||
    typeof value.useZScore !== 'boolean'
  ) {
    throw new Error('Firestore contiene el espacio compartido con formato no válido.');
  }
  const rawIdeas = value.ideas;
  const ideas = rawIdeas.filter(isIdeaItem);
  if (
    rawIdeas.length > 100 ||
    ideas.length !== rawIdeas.length ||
    new Set(ideas.map((idea) => idea.id)).size !== ideas.length ||
    !['ideas', 'weights', 'useZScore'].every((key) => key in value)
  ) {
    throw new Error('Firestore contiene propuestas o ponderaciones no válidas.');
  }
  const rawG = value.g;
  const rawGUpdatedBy = value.gUpdatedBy;
  const rawGUpdatedAt = value.gUpdatedAt;
  const rawRescuedIdeas = value.rescuedIdeas;
  const rescuedIdeas: Record<string, MemberId> = {};
  if (rawRescuedIdeas !== undefined) {
    if (!isRecord(rawRescuedIdeas)) {
      throw new Error('Firestore contiene rescates con formato no válido.');
    }
    for (const [ideaId, memberId] of Object.entries(rawRescuedIdeas)) {
      if (!ideaId || !isMemberId(memberId)) {
        throw new Error('Firestore contiene un rescate con datos no válidos.');
      }
      rescuedIdeas[ideaId] = memberId;
    }
  }
  return {
    ideas,
    weights: decodeWeights(value.weights),
    useZScore: value.useZScore,
    g:
      typeof rawG === 'number' && Number.isFinite(rawG) && rawG >= 0 && rawG <= 100
        ? rawG
        : 50,
    gUpdatedBy: isMemberId(rawGUpdatedBy) ? rawGUpdatedBy : null,
    gUpdatedAt: typeof rawGUpdatedAt === 'string' ? rawGUpdatedAt : null,
    rescuedIdeas,
  };
}

function isMemberId(value: unknown): value is MemberId {
  return typeof value === 'string' && MEMBER_IDS.some((memberId) => memberId === value);
}

function isFavoriteLimit(value: unknown): value is FavoriteLimit {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 18;
}

function isDecisionMode(value: unknown): value is DecisionMode {
  return value === 'direct' || value === 'score';
}

function decodeDecisionProgress(memberId: MemberId, value: unknown): DecisionProgress {
  if (!isRecord(value) || value.memberId !== memberId) {
    throw new Error('Firestore contiene el estado de votación con formato no válido.');
  }
  if (
    typeof value.started !== 'boolean' ||
    typeof value.phaseOneConfirmed !== 'boolean' ||
    typeof value.confirmed !== 'boolean'
  ) {
    throw new Error('Firestore contiene el estado de votación con datos no válidos.');
  }
  return {
    memberId,
    started: value.started,
    phaseOneConfirmed: value.phaseOneConfirmed,
    confirmed: value.confirmed,
  };
}

function decodeFavoriteBallot(value: unknown): {
  favorites: string[];
  favoriteLimit: FavoriteLimit;
  decisionMode: DecisionMode;
  vetoes: Record<string, string>;
  phaseOneConfirmed: boolean;
} {
  if (!isRecord(value) || !Array.isArray(value.favorites) || !isRecord(value.vetoes)) {
    throw new Error('Firestore contiene favoritas con formato no válido.');
  }
  const favorites = value.favorites;
  const favoriteLimit = value.favoriteLimit === undefined ? 3 : value.favoriteLimit;
  const phaseOneConfirmed = value.phaseOneConfirmed;
  const decisionMode = value.decisionMode === undefined
    ? 'score'
    : value.decisionMode;
  const vetoes: Record<string, string> = {};
  if (
    !isFavoriteLimit(favoriteLimit) ||
    !isDecisionMode(decisionMode) ||
    favorites.length > favoriteLimit ||
    favorites.some((ideaId) => typeof ideaId !== 'string' || !ideaId) ||
    new Set(favorites).size !== favorites.length
  ) {
    throw new Error('Firestore contiene una selección de favoritas no válida.');
  }
  for (const [ideaId, reason] of Object.entries(value.vetoes)) {
    if (typeof reason !== 'string' || !reason.trim() || reason.length > 500) {
      throw new Error('Firestore contiene un motivo de veto no válido.');
    }
    vetoes[ideaId] = reason;
  }
  if (
    Object.keys(vetoes).length > 1 ||
    typeof phaseOneConfirmed !== 'boolean' ||
    (phaseOneConfirmed && favorites.length !== favoriteLimit)
  ) {
    throw new Error('Firestore contiene una votación de fase 1 no válida.');
  }
  return {
    favorites,
    favoriteLimit,
    decisionMode,
    vetoes,
    phaseOneConfirmed,
  };
}

function decodePersonalScores(
  value: unknown
): { scores: MemberDecision['scores']; confirmed: boolean } {
  if (!isRecord(value) || !isRecord(value.scores) || typeof value.confirmed !== 'boolean') {
    throw new Error('Firestore contiene puntuaciones personales con formato no válido.');
  }
  const scores: MemberDecision['scores'] = {};
  for (const [ideaId, rawScore] of Object.entries(value.scores)) {
    if (
      !ideaId ||
      !isRecord(rawScore) ||
      typeof rawScore.interes !== 'number' ||
      !Number.isInteger(rawScore.interes) ||
      rawScore.interes < 1 ||
      rawScore.interes > 5 ||
      typeof rawScore.confianza !== 'number' ||
      !Number.isInteger(rawScore.confianza) ||
      rawScore.confianza < 1 ||
      rawScore.confianza > 5
    ) {
      throw new Error('Firestore contiene una puntuación personal no válida.');
    }
    scores[ideaId] = { interes: rawScore.interes, confianza: rawScore.confianza };
  }
  return { scores, confirmed: value.confirmed };
}

export function isPermissionDenied(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'permission-denied'
  );
}

function isVetoType(value: unknown): value is MemberVote['veto'] {
  return (
    typeof value === 'string' &&
    ['ninguno', 'riesgo_datos', 'poco_atractivo'].some((veto) => veto === value)
  );
}

function isPreselectionStatus(value: unknown): value is PreselectionStatus {
  return value === 'atrae' || value === 'neutral' || value === 'descartada';
}

function decodeScores(value: unknown): MemberVote['scores'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Firestore contiene puntuaciones con formato no válido.');
  }
  const scores: MemberVote['scores'] = {};
  for (const [key, score] of Object.entries(value)) {
    const criterion = CRITERIA_ORDER.find((item) => item === key);
    if (
      !criterion ||
      typeof score !== 'number' ||
      !Number.isFinite(score) ||
      score < 1 ||
      score > 5
    ) {
      throw new Error('Firestore contiene una puntuación no válida.');
    }
    scores[criterion] = score;
  }
  return scores;
}

function decodeVote(value: unknown): {
  ideaId: string;
  memberId: MemberId;
  vote: MemberVote;
} {
  if (!value || typeof value !== 'object') {
    throw new Error('Firestore contiene un voto con formato no válido.');
  }
  const data = value as Record<string, unknown>;
  const ideaId = data.ideaId;
  const memberId = data.memberId;
  const veto = data.veto;
  const comment = data.comment;
  const isEstimated = data.isEstimated;
  const confirmed = data.confirmed;
  const updatedAt = data.updatedAt;

  if (
    typeof ideaId !== 'string' ||
    !isMemberId(memberId) ||
    !isVetoType(veto) ||
    typeof comment !== 'string' ||
    typeof isEstimated !== 'boolean' ||
    typeof confirmed !== 'boolean' ||
    !(updatedAt instanceof Timestamp)
  ) {
    throw new Error('Firestore contiene un voto con datos no válidos.');
  }

  return {
    ideaId,
    memberId,
    vote: {
      scores: decodeScores(data.scores),
      veto,
      comment,
      isEstimated,
      confirmed,
      updatedAt: updatedAt.toDate().toISOString(),
    },
  };
}

async function getMemberSession(user: User): Promise<MemberSession> {
  const db = getFirebaseFirestore();
  const profileRef = doc(db, 'memberProfiles', user.uid);
  const profile = await getDoc(profileRef);
  if (profile.exists()) {
    const memberId = profile.data().memberId;
    if (!isMemberId(memberId)) {
      throw new Error('El perfil de esta cuenta debe tener memberId A, B o C.');
    }
    return { userId: user.uid, memberId };
  }

  if (!user.emailVerified || !user.email) {
    await reload(user);
  }
  if (!user.emailVerified || !user.email) {
    throw new Error('Verifica tu correo electrónico y vuelve a iniciar sesión.');
  }
  await user.getIdToken(true);

  const signupConfig = await getDoc(doc(db, 'settings', 'memberSignup')).catch(
    (error: unknown) => {
      if (isPermissionDenied(error)) {
        throw new Error('Este correo no está autorizado para acceder al espacio del equipo.');
      }
      throw error;
    }
  );
  if (!signupConfig.exists()) {
    throw new Error('Falta configurar la lista de correos autorizados en Firestore.');
  }
  const signupData = signupConfig.data();
  const email = user.email.toLowerCase();
  let memberId: unknown = null;
  if (signupData.aimaneEmail === email) {
    memberId = 'A';
  } else if (signupData.stalinEmail === email) {
    memberId = 'B';
  } else if (signupData.joseEmail === email) {
    memberId = 'C';
  }
  if (!isMemberId(memberId)) {
    throw new Error('Este correo no está autorizado para acceder al espacio del equipo.');
  }
  await setDoc(profileRef, { memberId });
  return { userId: user.uid, memberId };
}

export async function restoreMemberSession(): Promise<MemberSession | null> {
  const auth = await getFirebaseAuth();
  const user = await waitForFirebaseUser(auth);
  return user ? getMemberSession(user) : null;
}

export async function signInMember(
  email: string,
  password: string
): Promise<MemberSession> {
  const auth = await getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  try {
    return await getMemberSession(credential.user);
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function signInWithGoogleMember(): Promise<MemberSession> {
  const auth = await getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  try {
    return await getMemberSession(credential.user);
  } catch (error) {
    await signOut(auth);
    throw error;
  }
}

export async function connectGoogleMail(): Promise<string> {
  const auth = await getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Inicia sesión con tu cuenta del equipo antes de enviar la presentación.');
  }

  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/gmail.send');
  provider.setCustomParameters({ prompt: 'select_account' });

  const isGoogleLinked = user.providerData.some(
    (providerInfo) => providerInfo.providerId === 'google.com'
  );
  const credential = isGoogleLinked
    ? await reauthenticateWithPopup(user, provider)
    : await linkWithPopup(user, provider);
  const googleCredential = GoogleAuthProvider.credentialFromResult(credential);
  if (!googleCredential?.accessToken) {
    throw new Error('Google no devolvió un permiso de acceso para enviar el correo.');
  }
  return googleCredential.accessToken;
}

export async function getMemberIdToken(): Promise<string> {
  const auth = await getFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Inicia sesión con una cuenta autorizada del equipo.');
  }
  return user.getIdToken();
}

export async function registerMember(email: string, password: string): Promise<void> {
  const auth = await getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password
  );
  try {
    await sendEmailVerification(credential.user);
  } catch (error) {
    await signOut(auth);
    throw new Error(
      `La cuenta se creó, pero no se pudo enviar el correo de verificación. ${error instanceof Error ? error.message : ''}`
    );
  }
  await signOut(auth);
}

export async function signOutMember(): Promise<void> {
  const auth = await getFirebaseAuth();
  await signOut(auth);
}

export async function loadOwnTeamDecision(memberId: MemberId): Promise<MemberDecision> {
  const db = getFirebaseFirestore();
  const [favoritesSnapshot, scoresSnapshot, progressSnapshot] = await Promise.all([
    getDoc(doc(db, 'teamFavorites', memberId)).catch((error: unknown) => {
      if (isPermissionDenied(error)) {
        throw new Error(`Firestore denegó la lectura de teamFavorites/${memberId}. Comprueba que publicaste las reglas nuevas en el proyecto Firebase usado por Vercel.`);
      }
      throw error;
    }),
    getDoc(doc(db, 'teamScores', memberId)).catch((error: unknown) => {
      if (isPermissionDenied(error)) {
        throw new Error(`Firestore denegó la lectura de teamScores/${memberId}. Comprueba que publicaste las reglas nuevas en el proyecto Firebase usado por Vercel.`);
      }
      throw error;
    }),
    getDoc(doc(db, 'decisionProgress', memberId)).catch((error: unknown) => {
      if (isPermissionDenied(error)) {
        throw new Error(`Firestore denegó la lectura de decisionProgress/${memberId}. Comprueba que publicaste las reglas nuevas en el proyecto Firebase usado por Vercel.`);
      }
      throw error;
    }),
  ]);
  const decision = createEmptyMemberDecision();
  if (favoritesSnapshot.exists()) {
    Object.assign(decision, decodeFavoriteBallot(favoritesSnapshot.data()));
  }
  if (scoresSnapshot.exists()) {
    const personalScores = decodePersonalScores(scoresSnapshot.data());
    decision.scores = personalScores.scores;
    decision.confirmed = personalScores.confirmed;
  }
  if (progressSnapshot.exists()) {
    const progress = decodeDecisionProgress(memberId, progressSnapshot.data());
    decision.started = progress.started;
    decision.phaseOneConfirmed = progress.phaseOneConfirmed;
    decision.confirmed = progress.confirmed;
  }
  return decision;
}

export async function loadTeamFavoriteBallots(): Promise<
  Record<MemberId, {
    favorites: string[];
    favoriteLimit: FavoriteLimit;
    decisionMode: DecisionMode;
    vetoes: Record<string, string>;
  }>
> {
  const db = getFirebaseFirestore();
  const ballots = {} as Record<
    MemberId,
    {
      favorites: string[];
      favoriteLimit: FavoriteLimit;
      decisionMode: DecisionMode;
      vetoes: Record<string, string>;
    }
  >;
  for (const memberId of MEMBER_IDS) {
    const snapshot = await getDoc(doc(db, 'teamFavorites', memberId));
    const ballot = snapshot.exists()
      ? decodeFavoriteBallot(snapshot.data())
      : {
          favorites: [],
          favoriteLimit: 3 as FavoriteLimit,
          decisionMode: 'direct' as DecisionMode,
          vetoes: {},
          phaseOneConfirmed: false,
        };
    ballots[memberId] = {
      favorites: ballot.favorites,
      favoriteLimit: ballot.favoriteLimit,
      decisionMode: ballot.decisionMode,
      vetoes: ballot.vetoes,
    };
  }
  return ballots;
}

export async function loadRevealedTeamScores(): Promise<
  Record<MemberId, MemberDecision['scores']>
> {
  const db = getFirebaseFirestore();
  const revealed = {} as Record<MemberId, MemberDecision['scores']>;
  for (const memberId of MEMBER_IDS) {
    const snapshot = await getDoc(doc(db, 'teamScores', memberId));
    revealed[memberId] = snapshot.exists()
      ? decodePersonalScores(snapshot.data()).scores
      : {};
  }
  return revealed;
}

export function subscribeToDecisionProgress(
  onProgress: (progress: Record<MemberId, DecisionProgress>) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(getFirebaseFirestore(), 'decisionProgress'),
    (snapshot) => {
      const progress = {} as Record<MemberId, DecisionProgress>;
      for (const memberId of MEMBER_IDS) {
        progress[memberId] = {
          memberId,
          started: false,
          phaseOneConfirmed: false,
          confirmed: false,
        };
      }
      for (const document of snapshot.docs) {
        if (!isMemberId(document.id)) {
          throw new Error('Firestore contiene un perfil de progreso no reconocido.');
        }
        progress[document.id] = decodeDecisionProgress(
          document.id,
          document.data()
        );
      }
      onProgress(progress);
    },
    onError
  );
}

export async function loadDecisionProgress(): Promise<
  Record<MemberId, DecisionProgress>
> {
  const snapshot = await getDocs(
    collection(getFirebaseFirestore(), 'decisionProgress')
  ).catch((error: unknown) => {
    if (isPermissionDenied(error)) {
      throw new Error('Firestore denegó la consulta de la colección decisionProgress. Comprueba que las reglas permiten que un miembro autorizado lea el estado del equipo.');
    }
    throw error;
  });
  const progress = {} as Record<MemberId, DecisionProgress>;
  for (const memberId of MEMBER_IDS) {
    progress[memberId] = {
      memberId,
      started: false,
      phaseOneConfirmed: false,
      confirmed: false,
    };
  }
  for (const document of snapshot.docs) {
    if (!isMemberId(document.id)) {
      throw new Error('Firestore contiene un perfil de progreso no reconocido.');
    }
    progress[document.id] = decodeDecisionProgress(
      document.id,
      document.data()
    );
  }
  return progress;
}

export async function saveMemberDecision(
  session: MemberSession,
  decision: MemberDecision,
  ideaIds: string[]
): Promise<void> {
  if (
    !isFavoriteLimit(decision.favoriteLimit) ||
    !isDecisionMode(decision.decisionMode) ||
    decision.favorites.length > decision.favoriteLimit ||
    (decision.phaseOneConfirmed && decision.favorites.length !== decision.favoriteLimit) ||
    new Set(decision.favorites).size !== decision.favorites.length ||
    decision.favorites.some((ideaId) => !ideaIds.includes(ideaId)) ||
    Object.keys(decision.vetoes).length > 1 ||
    Object.entries(decision.vetoes).some(
      ([ideaId, reason]) =>
        !ideaIds.includes(ideaId) || !reason.trim() || reason.length > 500
    ) ||
    Object.entries(decision.scores).some(
      ([ideaId, score]) =>
        !ideaIds.includes(ideaId) ||
        !Number.isInteger(score.interes) ||
        score.interes < 1 ||
        score.interes > 5 ||
        !Number.isInteger(score.confianza) ||
        score.confianza < 1 ||
        score.confianza > 5
    )
  ) {
    throw new Error('No se guardó la votación porque contiene valores no válidos.');
  }
  const db = getFirebaseFirestore();
  const batch = writeBatch(db);
  const memberId = session.memberId;
  batch.set(doc(db, 'teamFavorites', memberId), {
    memberId,
    favorites: decision.favorites,
    favoriteLimit: decision.favoriteLimit,
    decisionMode: decision.decisionMode,
    vetoes: decision.vetoes,
    phaseOneConfirmed: decision.phaseOneConfirmed,
    updatedAt: Timestamp.now(),
  });
  batch.set(doc(db, 'teamScores', memberId), {
    memberId,
    scores: decision.scores,
    confirmed: decision.confirmed,
    updatedAt: Timestamp.now(),
  });
  batch.set(doc(db, 'decisionProgress', memberId), {
    memberId,
    started: decision.started,
    phaseOneConfirmed: decision.phaseOneConfirmed,
    confirmed: decision.confirmed,
    updatedAt: Timestamp.now(),
  });
  await batch.commit();
}

function decodePreselection(value: unknown): {
  ideaId: string;
  memberId: MemberId;
  selection: MemberPreselection;
} {
  if (!isRecord(value)) {
    throw new Error('Firestore contiene una preselección con formato no válido.');
  }
  const ideaId = value.ideaId;
  const memberId = value.memberId;
  const status = value.status;
  const favorita = value.favorita;
  if (
    typeof ideaId !== 'string' ||
    !ideaId ||
    !isMemberId(memberId) ||
    !isPreselectionStatus(status) ||
    typeof favorita !== 'boolean'
  ) {
    throw new Error('Firestore contiene una preselección con datos no válidos.');
  }
  return { ideaId, memberId, selection: { status, favorita } };
}

export async function loadSharedPreselections(): Promise<PreselectionsState> {
  const snapshot = await getDocs(
    collection(getFirebaseFirestore(), 'memberPreselections')
  );
  const preselections = createEmptyPreselections();
  for (const document of snapshot.docs) {
    const decoded = decodePreselection(document.data());
    preselections[decoded.memberId][decoded.ideaId] = decoded.selection;
  }
  return preselections;
}

export async function saveMemberPreselections(
  session: MemberSession,
  ideas: IdeaItem[],
  preselections: PreselectionsState
): Promise<void> {
  const db = getFirebaseFirestore();
  const batch = writeBatch(db);
  for (const idea of ideas) {
    const selection =
      preselections[session.memberId]?.[idea.id] ??
      { status: 'neutral', favorita: false };
    batch.set(
      doc(db, 'memberPreselections', `${idea.id}__${session.memberId}`),
      {
        ideaId: idea.id,
        memberId: session.memberId,
        status: selection.status,
        favorita: selection.favorita,
        updatedAt: Timestamp.now(),
      }
    );
  }
  await batch.commit();
}

export function subscribeToSharedPreselections(
  onPreselections: (preselections: PreselectionsState) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(getFirebaseFirestore(), 'memberPreselections'),
    (snapshot) => {
      const preselections = createEmptyPreselections();
      for (const document of snapshot.docs) {
        const decoded = decodePreselection(document.data());
        preselections[decoded.memberId][decoded.ideaId] = decoded.selection;
      }
      onPreselections(preselections);
    },
    onError
  );
}

export async function loadSharedWorkspace(
  fallback: SharedWorkspace
): Promise<SharedWorkspace> {
  const db = getFirebaseFirestore();
  const workspaceRef = doc(db, 'sharedWorkspace', 'current');
  const decodedFallback = decodeSharedWorkspace(fallback);
  try {
    return await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(workspaceRef);
      if (snapshot.exists()) {
        return decodeSharedWorkspace(snapshot.data());
      }
      transaction.set(workspaceRef, decodedFallback);
      return decodedFallback;
    });
  } catch (error) {
    if (isPermissionDenied(error)) {
      throw new Error(
        'Firestore ha rechazado el espacio compartido. Publica las reglas actualizadas del archivo firestore.rules y vuelve a entrar.'
      );
    }
    throw error;
  }
}

export async function saveSharedWorkspace(workspace: SharedWorkspace): Promise<void> {
  const validatedWorkspace = decodeSharedWorkspace(workspace);
  await setDoc(
    doc(getFirebaseFirestore(), 'sharedWorkspace', 'current'),
    validatedWorkspace
  );
}

export function subscribeToSharedWorkspace(
  onWorkspace: (workspace: SharedWorkspace) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(getFirebaseFirestore(), 'sharedWorkspace', 'current'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onError(new Error('No existe el documento del espacio compartido en Firestore.'));
        return;
      }
      try {
        onWorkspace(decodeSharedWorkspace(snapshot.data()));
      } catch (error) {
        onError(
          error instanceof Error
            ? error
            : new Error('Firestore contiene el espacio compartido con formato no válido.')
        );
      }
    },
    onError
  );
}

export async function saveMemberVotes(
  session: MemberSession,
  ideas: IdeaItem[],
  votes: VotesState
): Promise<void> {
  const db = getFirebaseFirestore();
  const batch = writeBatch(db);
  for (const idea of ideas) {
    const vote = votes[idea.id]?.[session.memberId];
    const updatedAt = vote?.updatedAt ? new Date(vote.updatedAt) : new Date();
    if (!Number.isFinite(updatedAt.getTime())) {
      throw new Error(`La fecha del voto de «${idea.title}» no es válida.`);
    }
    batch.set(doc(db, 'memberVotes', `${idea.id}__${session.memberId}`), {
      ideaId: idea.id,
      memberId: session.memberId,
      scores: vote?.scores ?? {},
      veto: vote?.veto ?? 'ninguno',
      comment: vote?.comment ?? '',
      isEstimated: Boolean(vote?.isEstimated),
      confirmed: Boolean(vote?.confirmed),
      updatedAt: Timestamp.fromDate(updatedAt),
    });
  }
  await batch.commit();
}

export function subscribeToSharedVotes(
  onVotes: (votes: VotesState) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(getFirebaseFirestore(), 'memberVotes'),
    (snapshot) => {
      const votes: VotesState = {};
      for (const document of snapshot.docs) {
        const decoded = decodeVote(document.data());
        votes[decoded.ideaId] ??= {} as Record<MemberId, MemberVote>;
        votes[decoded.ideaId][decoded.memberId] = decoded.vote;
      }
      onVotes(votes);
    },
    onError
  );
}
