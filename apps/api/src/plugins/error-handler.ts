import type { FastifyInstance } from "fastify";

/** Installs the shared error contract on the root instance.
 *  Call it directly (not through `app.register`): a registered plugin gets its own scope, so the handler
 *  would silently not apply to the routes registered next to it. */
export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error, requestId: request.id }, "request failed");
    const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    // one contract for every error in every service: { error: { code, message, requestId } }
    reply.code(statusCode).send({
      error: {
        code: statusCode === 500 ? "INTERNAL_ERROR" : (error.code ?? "ERROR"),
        message: statusCode === 500 ? "Something went wrong" : error.message,
        requestId: request.id,
      },
    });
  });
}
