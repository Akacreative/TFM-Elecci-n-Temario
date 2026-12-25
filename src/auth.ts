import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  Timestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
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
import type { IdeaItem, MemberId, MemberVote, VotesState } from './types';
import { CRITERIA_ORDER, MEMBER_IDS } from './utils/scoring';

export interface MemberSession {
  userId: string;
  memberId: MemberId;
}

function isMemberId(value: unknown): value is MemberId {
  return typeof value === 'string' && MEMBER_IDS.some((memberId) => memberId === value);
}

function isPermissionDenied(error: unknown): boolean {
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

export async function loadSharedVotes(): Promise<VotesState> {
  const snapshot = await getDocs(collection(getFirebaseFirestore(), 'memberVotes'));
  const votes: VotesState = {};
  for (const document of snapshot.docs) {
    const decoded = decodeVote(document.data());
    votes[decoded.ideaId] ??= {} as Record<MemberId, MemberVote>;
    votes[decoded.ideaId][decoded.memberId] = decoded.vote;
  }
  return votes;
}

export async function saveMemberVotes(
  session: MemberSession,
  ideas: IdeaItem[],
  votes: VotesState
): Promise<void> {
  const db = getFirebaseFirestore();
  const batch = writeBatch(db);
  for (const idea of ideas) {
    if (idea.isCustom) continue;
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
