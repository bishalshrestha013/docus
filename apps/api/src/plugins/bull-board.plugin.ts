
import type { FastifyPluginAsync } from "fastify";

import basicAuth from "@fastify/basic-auth";

import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { FastifyAdapter } from "@bull-board/fastify";

import { env } from "../config/env.js";

const BULL_BOARD_PATH = "/admin/queues";

export const bullBoardPlugin: FastifyPluginAsync = async (app) => {
  const username = env.BULL_BOARD_USERNAME;
  const password = env.BULL_BOARD_PASSWORD;

  if (!username || !password) {
    throw new Error("Bull Board credentials are missing");
  }

  await app.register(basicAuth, {
    validate: async (providedUsername, providedPassword) => {
      if (
        providedUsername !== username ||
        providedPassword !== password
      ) {
        throw new Error("Invalid credentials");
      }
    },

    authenticate: {
      realm: "PDF Service Administration",
    },
  });

  app.addHook("onRequest", app.basicAuth);

  const serverAdapter = new FastifyAdapter();

  serverAdapter.setBasePath(BULL_BOARD_PATH);

  createBullBoard({
    queues: [
      new BullMQAdapter(app.pdfQueue, {
        readOnlyMode: true,
      }),
    ],

    serverAdapter,
  });

  await app.register(serverAdapter.registerPlugin(), {
    prefix: BULL_BOARD_PATH,
  });

  app.log.info(
    { path: BULL_BOARD_PATH },
    "Bull Board initialized"
  );
};
