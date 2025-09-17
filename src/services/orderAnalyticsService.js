const dbConnection = require("../database/connection");
const logger = require("../utils/logger");

class OrderAnalyticsService {
  constructor() {
    this.dbConnection = dbConnection;
  }

  async getDatabase() {
    return await this.dbConnection.connect();
  }

  /**
   * Get most ordered items for a specific time period
   */
  async getMostOrderedItems(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        { $unwind: "$order.items" },
        {
          $group: {
            _id: {
              itemId: "$order.items.id",
              itemName: "$order.items.name",
            },
            totalQuantity: { $sum: "$order.items.quantity" },
            totalRevenue: { $sum: { $toDouble: "$order.items.amount" } },
            orderCount: { $sum: 1 },
          },
        },
        { $sort: { totalQuantity: -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        startDate: startDateStr,
        items: results.map((item) => ({
          itemId: item._id.itemId,
          itemName: item._id.itemName,
          totalQuantity: item.totalQuantity,
          totalRevenue: item.totalRevenue,
          orderCount: item.orderCount,
          avgQuantityPerOrder: (item.totalQuantity / item.orderCount).toFixed(
            2
          ),
        })),
      };
    } catch (error) {
      logger.error("Error getting most ordered items:", error);
      throw error;
    }
  }

  /**
   * Get sales summary for a time period
   */
  async getSalesSummary(storeId, days = 7) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalRevenue: { $sum: { $toDouble: "$order.total" } },
            totalSubtotal: { $sum: { $toDouble: "$order.subTotal" } },
            totalDeliveryCharges: {
              $sum: { $toDouble: "$order.deliveryCharge" },
            },
            totalOffers: { $sum: { $toDouble: "$order.offers" } },
            totalRefunded: { $sum: { $toDouble: "$order.refundAmount" } },
            deliveryOrders: {
              $sum: { $cond: [{ $eq: ["$order.type", "DELIVERY"] }, 1, 0] },
            },
            pickupOrders: {
              $sum: { $cond: [{ $eq: ["$order.type", "PICKUP"] }, 1, 0] },
            },
            collectionOrders: {
              $sum: { $cond: [{ $eq: ["$order.type", "COLLECTION"] }, 1, 0] },
            },
            onlinePayments: {
              $sum: { $cond: [{ $eq: ["$order.mode", "ONLINE"] }, 1, 0] },
            },
            cashPayments: {
              $sum: { $cond: [{ $eq: ["$order.mode", "CASH"] }, 1, 0] },
            },
            cardPayments: {
              $sum: { $cond: [{ $eq: ["$order.mode", "CARD"] }, 1, 0] },
            },
            walletPayments: {
              $sum: { $cond: [{ $eq: ["$order.mode", "WALLET"] }, 1, 0] },
            },
            giftCardPayments: {
              $sum: { $cond: [{ $eq: ["$order.mode", "GIFT_CARD"] }, 1, 0] },
            },
          },
        },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();
      const summary = results[0] || {};

      return {
        success: true,
        period: `Last ${days} days`,
        startDate: startDateStr,
        summary: {
          totalOrders: summary.totalOrders || 0,
          totalRevenue: summary.totalRevenue || 0,
          averageOrderValue:
            summary.totalOrders > 0
              ? (summary.totalRevenue / summary.totalOrders).toFixed(2)
              : "0.00",
          totalDeliveryCharges: summary.totalDeliveryCharges || 0,
          totalOffers: summary.totalOffers || 0,
          totalRefunded: summary.totalRefunded || 0,
          deliveryOrders: summary.deliveryOrders || 0,
          pickupOrders: summary.pickupOrders || 0,
          collectionOrders: summary.collectionOrders || 0,
          onlinePayments: summary.onlinePayments || 0,
          cashPayments: summary.cashPayments || 0,
          cardPayments: summary.cardPayments || 0,
          walletPayments: summary.walletPayments || 0,
          giftCardPayments: summary.giftCardPayments || 0,
          deliveryPercentage:
            summary.totalOrders > 0
              ? ((summary.deliveryOrders / summary.totalOrders) * 100).toFixed(
                  1
                )
              : "0.0",
          collectionPercentage:
            summary.totalOrders > 0
              ? (
                  (summary.collectionOrders / summary.totalOrders) *
                  100
                ).toFixed(1)
              : "0.0",
          onlinePaymentPercentage:
            summary.totalOrders > 0
              ? ((summary.onlinePayments / summary.totalOrders) * 100).toFixed(
                  1
                )
              : "0.0",
          cashPaymentPercentage:
            summary.totalOrders > 0
              ? ((summary.cashPayments / summary.totalOrders) * 100).toFixed(1)
              : "0.0",
          cardPaymentPercentage:
            summary.totalOrders > 0
              ? ((summary.cardPayments / summary.totalOrders) * 100).toFixed(1)
              : "0.0",
        },
      };
    } catch (error) {
      logger.error("Error getting sales summary:", error);
      throw error;
    }
  }

  /**
   * Get daily order trends
   */
  async getDailyOrderTrends(storeId, days = 7) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: "$order.date",
            orderCount: { $sum: 1 },
            totalRevenue: { $sum: { $toDouble: "$order.total" } },
            averageOrderValue: { $avg: { $toDouble: "$order.total" } },
          },
        },
        { $sort: { _id: 1 } },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        trends: results.map((day) => ({
          date: day._id,
          orderCount: day.orderCount,
          totalRevenue: day.totalRevenue.toFixed(2),
          averageOrderValue: day.averageOrderValue.toFixed(2),
        })),
      };
    } catch (error) {
      logger.error("Error getting daily order trends:", error);
      throw error;
    }
  }

  /**
   * Get customer analytics
   */
  async getCustomerAnalytics(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: "$customer.customer_id",
            customerName: { $first: "$customer.name" },
            customerEmail: { $first: "$customer.email" },
            customerPhone: { $first: "$customer.phone" },
            orderCount: { $sum: 1 },
            totalSpent: { $sum: { $toDouble: "$order.total" } },
            averageOrderValue: { $avg: { $toDouble: "$order.total" } },
          },
        },
        { $sort: { totalSpent: -1 } },
        { $limit: 10 },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        topCustomers: results.map((customer) => ({
          customerId: customer._id,
          name: customer.customerName,
          email: customer.customerEmail,
          phone: customer.customerPhone,
          orderCount: customer.orderCount,
          totalSpent: customer.totalSpent.toFixed(2),
          averageOrderValue: customer.averageOrderValue.toFixed(2),
        })),
      };
    } catch (error) {
      logger.error("Error getting customer analytics:", error);
      throw error;
    }
  }

  /**
   * Get payment method analytics
   */
  async getPaymentAnalytics(storeId, days = 30) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: null,
            totalCardPayments: { $sum: { $toDouble: "$payment.card" } },
            totalCashPayments: { $sum: { $toDouble: "$payment.cash" } },
            totalWalletPayments: { $sum: { $toDouble: "$payment.wallet" } },
            totalGiftCardPayments: {
              $sum: { $toDouble: "$payment.gift_card" },
            },
            cardOrders: {
              $sum: {
                $cond: [{ $gt: [{ $toDouble: "$payment.card" }, 0] }, 1, 0],
              },
            },
            cashOrders: {
              $sum: {
                $cond: [{ $gt: [{ $toDouble: "$payment.cash" }, 0] }, 1, 0],
              },
            },
            walletOrders: {
              $sum: {
                $cond: [{ $gt: [{ $toDouble: "$payment.wallet" }, 0] }, 1, 0],
              },
            },
            giftCardOrders: {
              $sum: {
                $cond: [
                  { $gt: [{ $toDouble: "$payment.gift_card" }, 0] },
                  1,
                  0,
                ],
              },
            },
            totalOrders: { $sum: 1 },
          },
        },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();
      const data = results[0] || {};

      return {
        success: true,
        period: `Last ${days} days`,
        paymentMethods: {
          card: {
            amount: data.totalCardPayments || 0,
            orders: data.cardOrders || 0,
            percentage:
              data.totalOrders > 0
                ? ((data.cardOrders / data.totalOrders) * 100).toFixed(1)
                : 0,
          },
          cash: {
            amount: data.totalCashPayments || 0,
            orders: data.cashOrders || 0,
            percentage:
              data.totalOrders > 0
                ? ((data.cashOrders / data.totalOrders) * 100).toFixed(1)
                : 0,
          },
          wallet: {
            amount: data.totalWalletPayments || 0,
            orders: data.walletOrders || 0,
            percentage:
              data.totalOrders > 0
                ? ((data.walletOrders / data.totalOrders) * 100).toFixed(1)
                : 0,
          },
          giftCard: {
            amount: data.totalGiftCardPayments || 0,
            orders: data.giftCardOrders || 0,
            percentage:
              data.totalOrders > 0
                ? ((data.giftCardOrders / data.totalOrders) * 100).toFixed(1)
                : 0,
          },
        },
      };
    } catch (error) {
      logger.error("Error getting payment analytics:", error);
      throw error;
    }
  }

  /**
   * Search orders by customer, item, or date
   */
  async searchOrders(storeId, searchTerm, limit = 20) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    try {
      const pipeline = [
        {
          $match: {
            $or: [
              { "customer.name": { $regex: searchTerm, $options: "i" } },
              { "customer.email": { $regex: searchTerm, $options: "i" } },
              { "customer.phone": { $regex: searchTerm, $options: "i" } },
              { "order.items.name": { $regex: searchTerm, $options: "i" } },
              { "order.date": { $regex: searchTerm, $options: "i" } },
            ],
          },
        },
        { $sort: { "order.date": -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        searchTerm,
        orders: results.map((order) => ({
          orderId: order.order.orderId,
          customer: order.customer.name,
          items: order.order.items.map(
            (item) => `${item.name} (${item.quantity})`
          ),
          total: order.order.total,
          type: order.order.type,
          mode: order.order.mode,
          date: order.order.date,
        })),
      };
    } catch (error) {
      logger.error("Error searching orders:", error);
      throw error;
    }
  }

  /**
   * Get total payments by method
   */
  async getTotalPaymentsByMethod(storeId, days = 7) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: null,
            totalCashPayments: { $sum: { $toDouble: "$payment.cash" } },
            totalWalletPayments: { $sum: { $toDouble: "$payment.wallet" } },
            totalGiftCardPayments: {
              $sum: { $toDouble: "$payment.gift_card" },
            },
            totalCardPayments: { $sum: { $toDouble: "$payment.card" } },
          },
        },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();
      const data = results[0] || {};

      return {
        success: true,
        period: `Last ${days} days`,
        paymentsByMethod: {
          cash: Number(data.totalCashPayments || 0).toFixed(2),
          wallet: Number(data.totalWalletPayments || 0).toFixed(2),
          gift_card: Number(data.totalGiftCardPayments || 0).toFixed(2),
          card: Number(data.totalCardPayments || 0).toFixed(2),
        },
      };
    } catch (error) {
      logger.error("Error getting total payments by method:", error);
      throw error;
    }
  }

  /**
   * Get total refund amount
   */
  async getTotalRefundAmount(storeId, days = 7) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: null,
            totalCashRefund: { $sum: { $toDouble: "$refund.cash" } },
            totalWalletRefund: { $sum: { $toDouble: "$refund.wallet" } },
            totalGiftCardRefund: { $sum: { $toDouble: "$refund.gift_card" } },
            totalCardRefund: { $sum: { $toDouble: "$refund.card" } },
            totalRefundAmount: { $sum: { $toDouble: "$order.refundAmount" } },
          },
        },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();
      const data = results[0] || {};

      return {
        success: true,
        period: `Last ${days} days`,
        refunds: {
          cash: Number(data.totalCashRefund || 0).toFixed(2),
          wallet: Number(data.totalWalletRefund || 0).toFixed(2),
          gift_card: Number(data.totalGiftCardRefund || 0).toFixed(2),
          card: Number(data.totalCardRefund || 0).toFixed(2),
          total: Number(data.totalRefundAmount || 0).toFixed(2),
        },
      };
    } catch (error) {
      logger.error("Error getting total refund amount:", error);
      throw error;
    }
  }

  /**
   * Get top selling items by quantity
   */
  async getTopSellingItems(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        { $unwind: "$order.items" },
        {
          $group: {
            _id: {
              itemId: "$order.items.id",
              itemName: "$order.items.name",
            },
            totalQuantitySold: { $sum: "$order.items.quantity" },
            totalRevenue: { $sum: { $toDouble: "$order.items.amount" } },
            orderCount: { $sum: 1 },
          },
        },
        { $sort: { totalQuantitySold: -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        topSellingItems: results.map((item, index) => ({
          rank: index + 1,
          itemId: item._id.itemId,
          name: item._id.itemName,
          quantitySold: item.totalQuantitySold,
          revenue: Number(item.totalRevenue).toFixed(2),
          orderCount: item.orderCount,
        })),
      };
    } catch (error) {
      logger.error("Error getting top selling items:", error);
      throw error;
    }
  }

  /**
   * Get customers with the highest number of orders (frequently ordered)
   */
  async getFrequentCustomers(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: "$customer.customer_id",
            customerName: { $first: "$customer.name" },
            customerEmail: { $first: "$customer.email" },
            customerPhone: { $first: "$customer.phone" },
            orderCount: { $sum: 1 },
            totalSpent: { $sum: { $toDouble: "$order.total" } },
            averageOrderValue: { $avg: { $toDouble: "$order.total" } },
          },
        },
        { $sort: { orderCount: -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        frequentCustomers: results.map((customer, index) => ({
          rank: index + 1,
          customerId: customer._id,
          name: customer.customerName,
          email: customer.customerEmail,
          phone: customer.customerPhone,
          orderCount: customer.orderCount,
          totalSpent: Number(customer.totalSpent).toFixed(2),
          averageOrderValue: Number(customer.averageOrderValue).toFixed(2),
        })),
      };
    } catch (error) {
      logger.error("Error getting frequent customers:", error);
      throw error;
    }
  }

  /**
   * Get popular items by unique customer count
   */
  async getPopularItems(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        { $unwind: "$order.items" },
        {
          $group: {
            _id: {
              itemId: "$order.items.id",
              itemName: "$order.items.name",
              customerId: "$customer.customer_id",
            },
            totalQuantity: { $sum: "$order.items.quantity" },
            totalRevenue: { $sum: { $toDouble: "$order.items.amount" } },
          },
        },
        {
          $group: {
            _id: {
              itemId: "$_id.itemId",
              itemName: "$_id.itemName",
            },
            uniqueCustomers: { $sum: 1 },
            totalQuantity: { $sum: "$totalQuantity" },
            totalRevenue: { $sum: "$totalRevenue" },
          },
        },
        { $sort: { uniqueCustomers: -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        popularItems: results.map((item, index) => ({
          rank: index + 1,
          itemId: item._id.itemId,
          name: item._id.itemName,
          uniqueCustomers: item.uniqueCustomers,
          totalQuantity: item.totalQuantity,
          revenue: Number(item.totalRevenue).toFixed(2),
        })),
      };
    } catch (error) {
      logger.error("Error getting popular items:", error);
      throw error;
    }
  }

  /**
   * Get top spending customers
   */
  async getTopSpendingCustomers(storeId, days = 7, limit = 10) {
    const db = await this.getDatabase();
    const ordersCollection = db.collection("orderdetails");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startDateStr = startDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    try {
      const pipeline = [
        {
          $match: {
            "order.date": { $gte: startDateStr },
          },
        },
        {
          $group: {
            _id: "$customer.customer_id",
            customerName: { $first: "$customer.name" },
            customerEmail: { $first: "$customer.email" },
            customerPhone: { $first: "$customer.phone" },
            orderCount: { $sum: 1 },
            totalSpent: { $sum: { $toDouble: "$order.total" } },
            averageOrderValue: { $avg: { $toDouble: "$order.total" } },
          },
        },
        { $sort: { totalSpent: -1 } },
        { $limit: limit },
      ];

      const results = await ordersCollection.aggregate(pipeline).toArray();

      return {
        success: true,
        period: `Last ${days} days`,
        topSpendingCustomers: results.map((customer, index) => ({
          rank: index + 1,
          customerId: customer._id,
          name: customer.customerName,
          email: customer.customerEmail,
          phone: customer.customerPhone,
          orderCount: customer.orderCount,
          totalSpent: Number(customer.totalSpent).toFixed(2),
          averageOrderValue: Number(customer.averageOrderValue).toFixed(2),
        })),
      };
    } catch (error) {
      logger.error("Error getting top spending customers:", error);
      throw error;
    }
  }
}

module.exports = new OrderAnalyticsService();
