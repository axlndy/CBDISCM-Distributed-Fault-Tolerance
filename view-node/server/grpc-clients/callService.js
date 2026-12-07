// FAULT TOLERANCE HELPER
// Wraps every gRPC call with a deadline. If a node is down or too slow, we get a
// clean error instead of the request hanging forever. Controllers use this so a
// dead node only breaks ITS feature, never the whole app.
const { grpc } = require("./loadProto");

const DEADLINE_MS = Number(process.env.GRPC_DEADLINE_MS) || 2000;

function callService(client, method, request = {}) {
  return new Promise((resolve, reject) => {
    const deadline = new Date(Date.now() + DEADLINE_MS);
    client[method](request, { deadline }, (err, response) => {
      if (err) return reject(err);
      resolve(response);
    });
  });
}

// Turns a gRPC error into an HTTP status + message for the browser.
function toHttpError(err, serviceName) {
  switch (err.code) {
    case grpc.status.UNAVAILABLE: // node is off / unreachable
    case grpc.status.DEADLINE_EXCEEDED: // node too slow (probably down)
      return { status: 503, body: { error: `${serviceName} is currently unavailable. Please try again later.`, serviceDown: true } };
    case grpc.status.NOT_FOUND:
      return { status: 404, body: { error: err.details || "Not found" } };
    case grpc.status.INVALID_ARGUMENT:
    case grpc.status.FAILED_PRECONDITION:
    case grpc.status.ALREADY_EXISTS:
      return { status: 400, body: { error: err.details } };
    case grpc.status.UNAUTHENTICATED:
      return { status: 401, body: { error: err.details || "Please log in again." } };
    case grpc.status.PERMISSION_DENIED:
      return { status: 403, body: { error: err.details || "Not allowed." } };
    default:
      return { status: 500, body: { error: "Something went wrong." } };
  }
}

module.exports = { callService, toHttpError };
