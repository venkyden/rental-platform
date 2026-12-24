/**
 * Password rules, mirrored exactly from the backend validators in
 * backend/app/models/schemas.py (UserRegister.password,
 * ResetPasswordRequest.new_password, ChangePasswordRequest.new_password):
 *
 *   length 8 to 128      Field(min_length=8, max_length=128), counted in characters
 *   re.search(r"[A-Z]")  an ASCII capital
 *   re.search(r"[a-z]")  an ASCII small letter
 *   re.search(r"\d")     a digit (Python's \d on str is any Unicode decimal digit)
 *   re.search(r'[!@#$%^&*(),.?":{}|<>]')  one of these symbols, and only these
 *
 * Keep this file and those validators in step.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_SYMBOLS = '!@#$%^&*(),.?":{}|<>';

export type PasswordRuleId = 'length' | 'letters' | 'digit' | 'symbol';

export function checkPassword(password: string): Record<PasswordRuleId, boolean> {
    // Pydantic counts code points; spreading the string does the same in JS.
    const length = [...password].length;
    return {
        length: length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH,
        letters: /[A-Z]/.test(password) && /[a-z]/.test(password),
        digit: /\p{Nd}/u.test(password),
        symbol: [...password].some((c) => PASSWORD_SYMBOLS.includes(c)),
    };
}

export function isPasswordValid(password: string): boolean {
    return Object.values(checkPassword(password)).every(Boolean);
}
