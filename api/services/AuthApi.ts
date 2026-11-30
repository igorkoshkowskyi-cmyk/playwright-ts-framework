import { ApiError, type HttpClient } from '../http';
import type { Credentials, RegisterInput, User } from '../types';

export class AuthApi {
    constructor(private readonly http: HttpClient) {}

    /** Creates the user and signs the context in: the session cookie stays in the context. */
    register(input: RegisterInput): Promise<User> {
        return this.http.post<User>('/api/auth/register', input);
    }

    login({ email, password }: Credentials): Promise<User> {
        return this.http.post<User>('/api/auth/login', { email, password });
    }

    async logout() {
        await this.http.post('/api/auth/logout');
    }

    currentUser(): Promise<User> {
        return this.http.get<User>('/api/me');
    }

    /** Find-or-create for test accounts: a taken email means the account already exists. */
    async ensureRegistered(input: RegisterInput) {
        try {
            await this.register(input);
        } catch (error) {
            if (!(error instanceof ApiError && error.status === 409)) {
                throw error;
            }
        }
    }
}
