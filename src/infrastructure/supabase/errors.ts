export class SupabaseRepositoryError extends Error {
  constructor(
    message: string,
    public readonly cause: unknown
  ) {
    super(message);
    this.name = 'SupabaseRepositoryError';
  }
}

export function throwIfSupabaseError(error: { message: string } | null, operation: string): void {
  if (error) throw new SupabaseRepositoryError(`Falha ao ${operation}: ${error.message}`, error);
}
