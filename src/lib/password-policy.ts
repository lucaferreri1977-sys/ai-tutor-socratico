export const PASSWORD_POLICY_DESCRIPTION =
  'Minimo 8 caratteri con almeno 1 maiuscola, 1 minuscola, 1 numero e 1 carattere speciale (es. !@#$%&*_-).';

export function validateStrongPassword(password: string): { valid: boolean; error?: string } {
  const value = password.trim();
  if (value.length < 8) {
    return { valid: false, error: 'deve avere almeno 8 caratteri.' };
  }
  if (!/[A-Z]/.test(value)) {
    return { valid: false, error: 'deve contenere almeno una lettera MAIUSCOLA (A-Z).' };
  }
  if (!/[a-z]/.test(value)) {
    return { valid: false, error: 'deve contenere almeno una lettera minuscola (a-z).' };
  }
  if (!/[0-9]/.test(value)) {
    return { valid: false, error: 'deve contenere almeno un numero (0-9).' };
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    return { valid: false, error: 'deve contenere almeno un carattere speciale (es. ! @ # $ % & * _ -).' };
  }
  return { valid: true };
}

export function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = upper + lower + digits + symbols;

  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
