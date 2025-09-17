const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const logger = require("../utils/logger");
const nlpProcessor = require("./nlpProcessor");
const mcpExecutor = require("./mcpToolExecutor");

class WhatsAppService {
  constructor() {
    this.client = null;
    this.isReady = false;
    this.isInitializing = false;
    this.nlpProcessor = nlpProcessor;
    this.mcpExecutor = mcpExecutor;
    this.userSessions = new Map(); // Store user sessions
  }

  async initialize() {
    // Prevent multiple initializations
    if (this.isInitializing || this.client) {
      logger.info("WhatsApp service already initializing or initialized");
      return;
    }

    this.isInitializing = true;

    try {
      logger.info("Initializing WhatsApp service...");

      this.client = new Client({
        authStrategy: new LocalAuth({
          name: process.env.WHATSAPP_SESSION_NAME || "fvk-bot-session",
        }),
        puppeteer: {
          headless: true,
          args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-accelerated-2d-canvas",
            "--no-first-run",
            "--no-zygote",
            "--single-process",
            "--disable-gpu",
            "--disable-web-security",
            "--disable-features=VizDisplayCompositor",
          ],
          timeout: 60000, // Increase timeout to 60 seconds
        },
      });

      this.setupEventHandlers();

      await this.client.initialize();

      this.isInitializing = false;
      logger.info("WhatsApp service initialized successfully");
    } catch (error) {
      this.isInitializing = false;
      logger.error("Failed to initialize WhatsApp service:", error);
      throw error;
    }
  }

  setupEventHandlers() {
    // Prevent duplicate event handlers
    if (this.client && this.client.listenerCount("qr") > 0) {
      logger.info("Event handlers already set up");
      return;
    }

    // QR Code for authentication
    this.client.on("qr", (qr) => {
      logger.info("WhatsApp QR Code generated. Scan with your phone:");
      qrcode.generate(qr, { small: true });
      console.log(
        "\n📱 Scan the QR code above with WhatsApp on your phone to authenticate the bot"
      );
    });

    // Authentication successful
    this.client.on("authenticated", () => {
      logger.info("WhatsApp authenticated successfully");
    });

    // Client ready
    this.client.on("ready", () => {
      this.isReady = true;
      logger.info("🟢 WhatsApp Bot is ready and connected!");
      if (this.client.info && this.client.info.wid) {
        logger.info("Bot phone number:", this.client.info.wid.user);
      }
    });

    // Handle incoming messages
    this.client.on("message", async (message) => {
      try {
        await this.handleMessage(message);
      } catch (error) {
        logger.error("Error handling WhatsApp message:", error);
      }
    });

    // Handle disconnection
    this.client.on("disconnected", (reason) => {
      logger.warn("WhatsApp disconnected:", reason);
      this.isReady = false;

      // Attempt to reconnect after a delay
      setTimeout(() => {
        if (!this.isReady && !this.isInitializing) {
          logger.info("Attempting to reconnect WhatsApp...");
          this.initialize().catch((err) => {
            logger.error("Failed to reconnect WhatsApp:", err);
          });
        }
      }, 5000);
    });

    // Handle authentication failure
    this.client.on("auth_failure", (msg) => {
      logger.error("WhatsApp authentication failed:", msg);
      this.isReady = false;
    });

    // Handle client errors
    this.client.on("change_state", (state) => {
      logger.info("WhatsApp client state changed:", state);
    });
  }

  async handleMessage(message) {
    try {
      // Ignore messages from groups, status updates, and bot's own messages
      if (
        message.from === "status@broadcast" ||
        message.isGroupMsg ||
        (this.client.info &&
          this.client.info.wid &&
          message.from === this.client.info.wid._serialized)
      ) {
        return;
      }

      const fromUser = message.from;
      const messageText = message.body?.trim() || "";

      // Ignore empty messages or messages with only whitespace
      if (!messageText || messageText.length === 0) {
        logger.info(`📱 Ignoring empty message from ${fromUser}`);
        return;
      }

      let contact, userName;
      try {
        contact = await message.getContact();
        userName = contact.name || contact.pushname || fromUser;
      } catch (error) {
        logger.warn("Could not get contact info:", error);
        userName = fromUser;
      }

      logger.info(
        `📱 WhatsApp message from ${userName} (${fromUser}): ${messageText}`
      );

      // Get or create user session
      if (!this.userSessions.has(fromUser)) {
        this.userSessions.set(fromUser, {
          userId: fromUser,
          userName: userName,
          lastActivity: new Date(),
          context: {},
          storeId: "7409", // Default store ID for WhatsApp users
        });
        logger.info(
          `Created new WhatsApp session for user ${fromUser} with default store ID: 7409`
        );
      }

      const session = this.userSessions.get(fromUser);
      session.lastActivity = new Date();

      // Handle slash commands first
      if (messageText.startsWith("/")) {
        try {
          const response = await this.handleSlashCommand(
            fromUser,
            messageText,
            session
          );
          if (response) {
            await this.sendMessage(fromUser, response);
          }
        } catch (error) {
          logger.error("Error handling slash command:", error);
          await this.sendMessage(
            fromUser,
            "❌ Sorry, there was an error processing your command."
          );
        }
        return;
      }

      // Process the message with NLP
      try {
        const intentMatch = this.nlpProcessor.detectIntent(messageText);
        logger.info(
          `Detected intent: ${intentMatch.intent} (confidence: ${intentMatch.confidence})`
        );

        // Validate parameters
        const validationErrors = this.nlpProcessor.validateParameters(
          intentMatch.intent,
          intentMatch.parameters
        );

        if (validationErrors.length > 0) {
          await this.sendMessage(fromUser, `❌ ${validationErrors.join(". ")}`);
          return;
        }

        // Execute MCP tool
        const result = await this.mcpExecutor.executeTool(
          intentMatch.intent,
          intentMatch.parameters,
          session.storeId
        );

        // Update session with last interaction
        session.lastIntent = intentMatch.intent;
        session.lastInteraction = new Date();

        // Send response back to WhatsApp
        const response = result.success
          ? result.message
          : `❌ ${result.message}`;
        await this.sendMessage(fromUser, response);
      } catch (error) {
        logger.error("Error processing NLP or executing tool:", error);
        await this.sendMessage(
          fromUser,
          "❌ Sorry, I couldn't understand that. Please try again or type /help for commands."
        );
      }
    } catch (error) {
      logger.error("Error handling WhatsApp message:", error);
      await this.sendMessage(
        message.from,
        "❌ Sorry, something went wrong. Please try again."
      );
    }
  }

  async sendMessage(chatId, text, options = {}) {
    try {
      if (!this.isReady) {
        logger.warn("WhatsApp client not ready, cannot send message");
        return false;
      }

      // WhatsApp has a 4096 character limit per message
      if (text.length > 4096) {
        // Split long messages
        const chunks = this.splitMessage(text, 4096);
        for (const chunk of chunks) {
          await this.client.sendMessage(chatId, chunk);
          // Small delay between chunks
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      } else {
        await this.client.sendMessage(chatId, text);
      }

      logger.info(`📤 WhatsApp message sent to ${chatId}`);
      return true;
    } catch (error) {
      logger.error("Error sending WhatsApp message:", error);
      return false;
    }
  }

  splitMessage(text, maxLength) {
    const chunks = [];
    let currentChunk = "";
    const lines = text.split("\n");

    for (const line of lines) {
      if (currentChunk.length + line.length + 1 <= maxLength) {
        currentChunk += (currentChunk ? "\n" : "") + line;
      } else {
        if (currentChunk) {
          chunks.push(currentChunk);
          currentChunk = line;
        } else {
          // Line is too long, split it
          const words = line.split(" ");
          for (const word of words) {
            if (currentChunk.length + word.length + 1 <= maxLength) {
              currentChunk += (currentChunk ? " " : "") + word;
            } else {
              if (currentChunk) {
                chunks.push(currentChunk);
                currentChunk = word;
              } else {
                // Word is too long, truncate it
                chunks.push(word.substring(0, maxLength));
              }
            }
          }
        }
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk);
    }

    return chunks;
  }

  async sendMedia(chatId, mediaPath, caption = "") {
    try {
      if (!this.isReady) {
        logger.warn("WhatsApp client not ready, cannot send media");
        return false;
      }

      const media = MessageMedia.fromFilePath(mediaPath);
      await this.client.sendMessage(chatId, media, { caption });

      logger.info(`📤 WhatsApp media sent to ${chatId}`);
      return true;
    } catch (error) {
      logger.error("Error sending WhatsApp media:", error);
      return false;
    }
  }

  async getChats() {
    try {
      if (!this.isReady) return [];
      return await this.client.getChats();
    } catch (error) {
      logger.error("Error getting WhatsApp chats:", error);
      return [];
    }
  }

  async getContacts() {
    try {
      if (!this.isReady) return [];
      return await this.client.getContacts();
    } catch (error) {
      logger.error("Error getting WhatsApp contacts:", error);
      return [];
    }
  }

  getStatus() {
    return {
      isReady: this.isReady,
      isConnected: this.client ? this.client.pupBrowser !== null : false,
      activeSessions: this.userSessions.size,
      phoneNumber:
        this.isReady && this.client.info ? this.client.info.wid.user : null,
    };
  }

  // Handle slash commands for WhatsApp
  async handleSlashCommand(fromUser, messageText, session) {
    const parts = messageText.split(" ");
    const command = parts[0].toLowerCase();

    switch (command) {
      case "/setstoreid":
        if (parts.length < 2) {
          return "❌ Please provide a store ID. Usage: /setstoreid <storeId>";
        }

        const storeId = parts[1].toString(); // Ensure store ID is a string
        session.storeId = storeId;
        this.userSessions.set(fromUser, session);

        logger.info(
          `Updated store ID for WhatsApp user ${fromUser} to ${storeId}`
        );
        return `✅ Store ID updated to ${storeId}. You can now manage this store.`;

      case "/getstoreid":
        return `📍 Current store ID: ${session.storeId || "Not set"}`;

      case "/help":
        return (
          `🤖 *WhatsApp Bot Commands:*\n\n` +
          `📍 /setstoreid <id> - Set your store ID\n` +
          `📍 /getstoreid - Show current store ID\n` +
          `📍 /help - Show this help message\n\n` +
          `You can also use natural language commands like:\n` +
          `• "Store status"\n` +
          `• "Show menu"\n` +
          `• "Enable pizza category"\n` +
          `• "Set price for margherita to 12.99"`
        );

      default:
        return `❌ Unknown command: ${command}\nType /help for available commands.`;
    }
  }

  async destroy() {
    try {
      if (this.client) {
        await this.client.destroy();
        logger.info("WhatsApp service destroyed");
      }
    } catch (error) {
      logger.error("Error destroying WhatsApp service:", error);
    }
  }

  // Clean up old sessions (called periodically)
  cleanupSessions() {
    const now = new Date();
    const sessionTimeout = 24 * 60 * 60 * 1000; // 24 hours

    for (const [userId, session] of this.userSessions.entries()) {
      if (now - session.lastActivity > sessionTimeout) {
        this.userSessions.delete(userId);
        logger.info(`Cleaned up inactive WhatsApp session for user ${userId}`);
      }
    }
  }
}

module.exports = WhatsAppService;
