import { createCommentCloserServer, COMMENT_CLOSER_PATH } from "../src/comments/http";

const port = Number(process.env.PORT || process.argv.find((item) => item.startsWith("--port="))?.slice("--port=".length) || 8787);
const host = process.env.HOST || "127.0.0.1";

const server = createCommentCloserServer();
server.listen(port, host, () => {
  console.log(`Comment closer listening on http://${host}:${port}${COMMENT_CLOSER_PATH}`);
});
