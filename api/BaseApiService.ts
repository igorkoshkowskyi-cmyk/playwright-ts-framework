import type { HttpClient } from './http';

/** CRUD over one REST resource: POST /resource, GET, PUT and DELETE /resource/:id. */
export abstract class BaseApiService<TInput, TEntity extends { id: number }> {
    protected constructor(
        protected readonly http: HttpClient,
        protected readonly basePath: string
    ) {}

    create(input: TInput): Promise<TEntity> {
        return this.http.post<TEntity>(this.basePath, input);
    }

    getById(id: number): Promise<TEntity> {
        return this.http.get<TEntity>(`${this.basePath}/${id}`);
    }

    update(id: number, input: TInput): Promise<TEntity> {
        return this.http.put<TEntity>(`${this.basePath}/${id}`, input);
    }

    async delete(id: number) {
        // 204 No Content: only the status matters, the client throws ApiError on anything else
        await this.http.delete(`${this.basePath}/${id}`);
    }
}
