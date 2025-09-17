const dbConnection = require("./connection");
const logger = require("../utils/logger");

class MenuService {
  constructor() {
    this.menuCollectionName = process.env.COLLECTION_NAME || "storeconfigs";
  }

  async getCollection() {
    const db = await dbConnection.connect();
    return db.collection(this.menuCollectionName);
  }

  /**
   * Helper function to flatten menu structure from storeconfigs
   */
  flattenMenuItems(storeConfig) {
    const items = [];

    // Check for menu data in current first, then fall back to default
    const menuData = storeConfig?.current?.menu || storeConfig?.default?.menu;

    if (!menuData || !Array.isArray(menuData)) {
      logger.warn("No menu data found in current or default configuration");
      return items;
    }

    logger.info(`Found menu data with ${menuData.length} categories`);

    // Traverse categories (menu is array of categories)
    menuData.forEach((category) => {
      const categoryDisabled = category.show_online === 0;

      if (category.subcat && Array.isArray(category.subcat)) {
        // Traverse subcategories
        category.subcat.forEach((subcategory) => {
          const subcategoryDisabled = subcategory.show_online === 0;

          if (subcategory.item && Array.isArray(subcategory.item)) {
            // Extract items - INCLUDE ALL ITEMS, don't filter any out
            subcategory.item.forEach((item) => {
              const itemDisabled = item.show_online === 0;

              // Include ALL items but mark their disabled status
              items.push({
                id: item.id,
                name: item.name,
                price: parseFloat(item.price),
                category: category.name,
                subcategory: subcategory.name,
                description: item.description || "",
                available:
                  item.show_online === 1 &&
                  !categoryDisabled &&
                  !subcategoryDisabled,
                categoryDisabled: categoryDisabled,
                subcategoryDisabled: subcategoryDisabled,
                itemDisabled: itemDisabled,
                image: item.image || "",
                offer: item.offer || "NONE",
                delivery: item.delivery === 1,
                collection: item.collection === 1,
                itemId: item.id.toString(), // For compatibility with existing code
              });
            });
          }
        });
      }
    });

    logger.info(
      `Flattened ${items.length} items from menu structure (including disabled items)`
    );
    return items;
  }

  /**
   * Get all menu items for a store
   */
  async getMenuItems(storeId, filter = {}) {
    try {
      const collection = await this.getCollection();
      const storeConfig = await collection.findOne({
        storeId: storeId.toString(),
      });

      if (!storeConfig) {
        logger.warn(`Store configuration not found for storeId: ${storeId}`);
        return []; // Return empty array instead of null
      }

      // Flatten the complex menu structure
      let items = this.flattenMenuItems(storeConfig);

      if (items.length === 0) {
        logger.warn(`No menu items found for storeId: ${storeId}`);
        return [];
      }

      // Apply filters if provided
      if (filter.category) {
        items = items.filter((item) => item.category === filter.category);
      }

      if (filter.available !== undefined) {
        items = items.filter((item) => item.available === filter.available);
      }

      if (filter.name) {
        items = items.filter((item) =>
          item.name.toLowerCase().includes(filter.name.toLowerCase())
        );
      }

      logger.info(`Found ${items.length} menu items for store ${storeId}`);
      return items; // Return the filtered items array
    } catch (error) {
      logger.error(`Error getting menu for ${storeId}:`, error);
      throw error;
    }
  }

  /**
   * Add a new menu item
   * WARNING: This method is designed for simple menu structure.
   * For storeconfigs structure, items need to be added to specific categories/subcategories.
   * This will need to be updated to handle the complex nested structure.
   */
  async addMenuItem(storeId, menuItem) {
    try {
      logger.warn(
        "addMenuItem not fully compatible with storeconfigs structure yet"
      );
      const collection = await this.getCollection();

      // Generate a unique ID for the menu item
      const itemId = Date.now().toString();
      const newItem = {
        ...menuItem,
        itemId,
        createdAt: new Date(),
        updatedAt: new Date(),
        available: true,
      };

      const result = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $push: { items: newItem },
          $set: { updatedAt: new Date() },
        },
        { upsert: true }
      );

      logger.info(`Added menu item for store ${storeId}:`, newItem.name);
      return { success: true, itemId, item: newItem };
    } catch (error) {
      logger.error(`Error adding menu item for ${storeId}:`, error);
      throw error;
    }
  }

  /**
   * Update an existing menu item
   */
  async updateMenuItem(storeId, itemName, updates) {
    try {
      const collection = await this.getCollection();

      const updateFields = {};
      Object.keys(updates).forEach((key) => {
        updateFields[`items.$.${key}`] = updates[key];
      });
      updateFields["items.$.updatedAt"] = new Date();
      updateFields["updatedAt"] = new Date();

      const result = await collection.updateOne(
        {
          storeId: storeId.toString(),
          "items.name": { $regex: new RegExp(`^${itemName}$`, "i") },
        },
        { $set: updateFields }
      );

      if (result.matchedCount === 0) {
        throw new Error(`Menu item ${itemName} not found for store ${storeId}`);
      }

      logger.info(
        `Updated menu item ${itemName} for store ${storeId}:`,
        updates
      );
      return { success: true, itemName, updates };
    } catch (error) {
      logger.error(
        `Error updating menu item ${itemName} for ${storeId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Remove a menu item
   */
  async removeMenuItem(storeId, itemName) {
    try {
      const collection = await this.getCollection();

      const result = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $pull: {
            items: { name: { $regex: new RegExp(`^${itemName}$`, "i") } },
          },
          $set: { updatedAt: new Date() },
        }
      );

      if (result.modifiedCount === 0) {
        throw new Error(`Menu item ${itemName} not found for store ${storeId}`);
      }

      logger.info(`Removed menu item ${itemName} from store ${storeId}`);
      return { success: true, itemName };
    } catch (error) {
      logger.error(
        `Error removing menu item ${itemName} for ${storeId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Toggle item availability (enable/disable individual menu item)
   */
  async toggleItemAvailability(storeId, itemName, available) {
    try {
      const collection = await this.getCollection();
      const showOnline = available ? 1 : 0;

      // Update the item's show_online field in both current and default
      const updateResult = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $set: {
            "current.menu.$[].subcat.$[].item.$[item].show_online": showOnline,
            "default.menu.$[].subcat.$[].item.$[item].show_online": showOnline,
            updatedAt: new Date(),
          },
        },
        {
          arrayFilters: [
            { "item.name": { $regex: new RegExp("^" + itemName + "$", "i") } },
          ],
        }
      );

      if (updateResult.matchedCount === 0) {
        logger.warn(`Menu item "${itemName}" not found for store ${storeId}`);
        throw new Error(`Menu item ${itemName} not found for store ${storeId}`);
      }

      if (updateResult.modifiedCount === 0) {
        logger.warn(
          `No changes made to item "${itemName}" for store ${storeId}`
        );
        return { matchedCount: 1, modifiedCount: 0 }; // Item found but no changes needed
      }

      logger.info(
        `Menu item "${itemName}" ${
          available ? "enabled" : "disabled"
        } for store ${storeId}`
      );
      return updateResult;
    } catch (error) {
      logger.error(`Error toggling availability for item ${itemName}:`, error);
      throw error;
    }
  }

  /**
   * Update menu item price
   */
  async updateItemPrice(storeId, itemName, newPrice) {
    try {
      const collection = await this.getCollection();

      // Update the item's price in both current and default using the same structure as toggleItemAvailability
      const updateResult = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $set: {
            "current.menu.$[].subcat.$[].item.$[item].price":
              parseFloat(newPrice),
            "default.menu.$[].subcat.$[].item.$[item].price":
              parseFloat(newPrice),
            updatedAt: new Date(),
          },
        },
        {
          arrayFilters: [
            { "item.name": { $regex: new RegExp("^" + itemName + "$", "i") } },
          ],
        }
      );

      if (updateResult.matchedCount === 0) {
        throw new Error(`Menu item ${itemName} not found for store ${storeId}`);
      }

      logger.info(
        `Updated price for menu item ${itemName} to ${newPrice} for store ${storeId}`
      );
      return { success: true, itemName, newPrice: parseFloat(newPrice) };
    } catch (error) {
      logger.error(`Error updating price for item ${itemName}:`, error);
      throw error;
    }
  }

  /**
   * Get menu items by category
   */
  async getMenuByCategory(storeId, category) {
    try {
      const menu = await this.getMenuItems(storeId);
      if (!menu || !menu.items) {
        return [];
      }

      return menu.items.filter(
        (item) =>
          item.category &&
          item.category.toLowerCase() === category.toLowerCase()
      );
    } catch (error) {
      logger.error(
        `Error getting menu category ${category} for ${storeId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Search menu items by name
   */
  async searchMenuItems(storeId, searchTerm) {
    try {
      const items = await this.getMenuItems(storeId);
      if (!items || items.length === 0) {
        return [];
      }

      const term = searchTerm.toLowerCase();
      return items.filter(
        (item) =>
          item.name.toLowerCase().includes(term) ||
          (item.description && item.description.toLowerCase().includes(term))
      );
    } catch (error) {
      logger.error(`Error searching menu items for ${storeId}:`, error);
      throw error;
    }
  }

  /**
   * Toggle category availability (enable/disable entire category)
   */
  async toggleCategory(storeId, categoryName, available) {
    try {
      const collection = await this.getCollection();
      const showOnline = available ? 1 : 0;

      // Update the category's show_online field in both current and default
      const updateResult = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $set: {
            "current.menu.$[category].show_online": showOnline,
            "default.menu.$[category].show_online": showOnline,
            updatedAt: new Date(),
          },
        },
        {
          arrayFilters: [
            {
              "category.name": {
                $regex: new RegExp("^" + categoryName + "$", "i"),
              },
            },
          ],
        }
      );

      if (updateResult.matchedCount === 0) {
        logger.warn(
          `Category "${categoryName}" not found for store ${storeId}`
        );
        return { matchedCount: 0 };
      }

      logger.info(
        `Category "${categoryName}" ${
          available ? "enabled" : "disabled"
        } for store ${storeId}`
      );
      return updateResult;
    } catch (error) {
      logger.error(
        `Error toggling category ${categoryName} for ${storeId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Toggle subcategory availability (enable/disable entire subcategory)
   */
  async toggleSubcategory(storeId, subcategoryName, available) {
    try {
      const collection = await this.getCollection();
      const showOnline = available ? 1 : 0;

      // Update the subcategory's show_online field in both current and default
      const updateResult = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $set: {
            "current.menu.$[].subcat.$[subcat].show_online": showOnline,
            "default.menu.$[].subcat.$[subcat].show_online": showOnline,
            updatedAt: new Date(),
          },
        },
        {
          arrayFilters: [
            {
              "subcat.name": {
                $regex: new RegExp("^" + subcategoryName + "$", "i"),
              },
            },
          ],
        }
      );

      if (updateResult.matchedCount === 0) {
        logger.warn(
          `Subcategory "${subcategoryName}" not found for store ${storeId}`
        );
        return { matchedCount: 0 };
      }

      logger.info(
        `Subcategory "${subcategoryName}" ${
          available ? "enabled" : "disabled"
        } for store ${storeId}`
      );
      return updateResult;
    } catch (error) {
      logger.error(
        `Error toggling subcategory ${subcategoryName} for ${storeId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Revert menu to default configuration
   */
  async revertMenuToDefault(storeId) {
    try {
      const collection = await this.getCollection();
      const storeConfig = await collection.findOne({
        storeId: storeId.toString(),
      });

      if (!storeConfig) {
        throw new Error(`Store not found with ID: ${storeId}`);
      }

      if (!storeConfig.default || !storeConfig.default.menu) {
        throw new Error(
          `No default menu configuration found for store ${storeId}`
        );
      }

      // Copy the default menu to current menu
      const updateResult = await collection.updateOne(
        { storeId: storeId.toString() },
        {
          $set: {
            "current.menu": JSON.parse(
              JSON.stringify(storeConfig.default.menu)
            ),
            updatedAt: new Date(),
          },
        }
      );

      logger.info(`Menu reverted to default for store ${storeId}`);
      return updateResult;
    } catch (error) {
      logger.error(`Error reverting menu to default for ${storeId}:`, error);
      throw error;
    }
  }
}

module.exports = new MenuService();
