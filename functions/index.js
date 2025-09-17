const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { setGlobalOptions } = require("firebase-functions/v2");

setGlobalOptions({
  region: "us-central1",
  maxInstances: 10,
});

const MCPServer = require("../src/index");

const server = new MCPServer();

exports.mcpServer = onRequest(
  {
    cors: true,
    memory: "512MiB",
    timeoutSeconds: 60,
  },
  server.app
);

exports.telegramWebhook = onRequest(
  {
    cors: true,
    memory: "256MiB",
    timeoutSeconds: 30,
  },
  (req, res) => {
    server.app(req, res);
  }
);

exports.checkStoreClosures = onSchedule("every 1 minutes", async (event) => {
  const storeConfigService = require("../src/database/storeConfigService");
  const logger = require("../src/utils/logger");

  try {
    const expiredStores = await storeConfigService.getExpiredClosedStores();

    for (const store of expiredStores) {
      await storeConfigService.updateCurrentConfig(store.storeId, {
        tempClosed: false,
        tempClosedTill: null,
        tempCloseMessage: "",
      });

      logger.info(`Auto-reopened store ${store.storeId}`);
    }

    if (expiredStores.length > 0) {
      logger.info(`Automatically reopened ${expiredStores.length} stores`);
    }
  } catch (error) {
    logger.error("Error in scheduled store closure check:", error);
  }
});

// Scheduled function for cleanup tasks
exports.cleanupTasks = onSchedule("every 1 hours", async (event) => {
  const botController = require("../src/controllers/botController");
  const logger = require("../src/utils/logger");

  try {
    botController.cleanupOldSessions();
    logger.info("Completed scheduled cleanup tasks");
  } catch (error) {
    logger.error("Error in scheduled cleanup:", error);
  }
});

exports.healthCheck = onRequest(
  {
    cors: true,
    memory: "128MiB",
    timeoutSeconds: 10,
  },
  async (req, res) => {
    try {
      const dbConnection = require("../src/database/connection");

      const health = {
        status: "healthy",
        timestamp: new Date().toISOString(),
        version: "1.0.0",
        database: "checking...",
      };

      try {
        const dbHealthy = await dbConnection.ping();
        health.database = dbHealthy ? "connected" : "disconnected";
      } catch (dbError) {
        health.database = "error";
        health.status = "degraded";
      }

      const statusCode = health.status === "healthy" ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (error) {
      res.status(500).json({
        status: "unhealthy",
        error: error.message,
        timestamp: new Date().toISOString(),
      });
    }
  }
);
