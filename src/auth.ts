const AUTHORIZED_USERS = [
  { name: 'José Antonio', aliases: ['jose antonio', 'jose'] },
  { name: 'Stalin Jaramillo', aliases: ['stalin jaramillo', 'stalin'] },
  { name: 'Aimane Akalay', aliases: ['aimane akalay', 'aimane'] },
] as const;

function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function getAuthorizedUser(name: string): string | null {
  const normalizedName = normalizeName(name);
  if (!normalizedName) return null;

  return (
    AUTHORIZED_USERS.find((user) =>
      user.aliases.some((alias) => normalizeName(alias) === normalizedName)
    )?.name ?? null
  );
}
