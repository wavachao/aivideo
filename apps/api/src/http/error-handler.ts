import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";

export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "ROUTE_NOT_FOUND"
  | "DEPENDENCY_UNAVAILABLE"
  | "PROJECT_NOT_FOUND"
  | "PROJECT_REVISION_CONFLICT"
  | "AI_OUTPUT_INVALID"
  | "AI_PATCH_OUT_OF_SCOPE"
  | "ASSET_REJECTED"
  | "RENDER_PREFLIGHT_FAILED"
  | "RENDER_JOB_NOT_FOUND"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly details: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = "AppError";
  }
}

const errorResponse = (
  requestId: string,
  code: ApiErrorCode,
  message: string,
  details: Readonly<Record<string, unknown>> = {},
) => ({ error: { code, message, requestId, details } });

const hasValidation = (error: unknown): error is { validation: unknown } =>
  typeof error === "object" && error !== null && "validation" in error;

const normalizedError = (error: unknown) => {
  if (error instanceof AppError) return error;
  if (
    error instanceof ZodError ||
    (hasValidation(error) && error.validation !== undefined)
  )
    return new AppError(
      400,
      "VALIDATION_FAILED",
      "The request did not match the required format.",
    );
  return new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred.");
};

export const registerErrorHandler = (app: FastifyInstance) => {
  app.setNotFoundHandler((request, reply) =>
    reply
      .status(404)
      .send(
        errorResponse(
          request.id,
          "ROUTE_NOT_FOUND",
          "The requested route does not exist.",
        ),
      ),
  );
  app.setErrorHandler((error, request, reply) => {
    const normalized = normalizedError(error);
    void reply
      .status(normalized.statusCode)
      .send(
        errorResponse(
          request.id,
          normalized.code,
          normalized.message,
          normalized.details,
        ),
      );
  });
};
