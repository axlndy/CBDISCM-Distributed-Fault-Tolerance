// gRPC CLIENT: lets the gateway call functions on the Course node.
const { loadProto, grpc } = require("./loadProto");

const coursePackage = loadProto("course.proto", "course");
const COURSE_SERVICE_URL = process.env.COURSE_SERVICE_URL || "localhost:50052";

const client = new coursePackage.CourseService(COURSE_SERVICE_URL, grpc.credentials.createInsecure());

module.exports = client;
