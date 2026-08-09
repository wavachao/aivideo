import type { FastifyInstance } from "fastify";

export const createRequestIdFactory = () => {
  let sequence = 0;
  return () => {
    sequence += 1;
    return `req_${String(sequence).padStart(6, "0")}`;
  };
};

export const registerRequestContext = (app: FastifyInstance) => {
  app.addHook("onRequest", (request, reply, done) => {
    void reply.header("x-request-id", request.id);
    done();
  });
};
