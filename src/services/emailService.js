const nodemailer = require("nodemailer");
const fs = require("fs").promises;
const path = require("path");
const { Parser } = require("json2csv");
const XLSX = require("xlsx");
const logger = require("../utils/logger");

class EmailService {
  constructor() {
    this.transporter = null;
    this.initialized = false;
    this.defaultSalesReportEmail = "arunkumar.a@foodhub.com"; // Default email for sales reports
    this.init();
  }

  async init() {
    try {
      // Configure email transporter - using Gmail SMTP
      this.transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.EMAIL_USER || "your-email@gmail.com", // Set in .env
          pass: process.env.EMAIL_PASSWORD || "your-app-password", // Set in .env
        },
      });

      // Verify the transporter
      await this.transporter.verify();
      this.initialized = true;
      logger.info("📧 Email service initialized successfully");
    } catch (error) {
      logger.error("❌ Failed to initialize email service:", error);
      // Continue without email functionality
      this.initialized = false;
    }
  }

  async generateSalesReportCSV(salesData, reportType = "Sales Report") {
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `${reportType.replace(/ /g, "_")}_${timestamp}.csv`;
      const filepath = path.join(__dirname, "../../temp", filename);

      // Ensure temp directory exists
      await fs.mkdir(path.dirname(filepath), { recursive: true });

      // Prepare data for CSV
      let csvData = [];

      if (salesData.summary) {
        // Sales summary format
        csvData = [
          {
            Metric: "Total Orders",
            Value: salesData.summary?.totalOrders || 0,
          },
          {
            Metric: "Total Revenue",
            Value: `$${Number(salesData.summary?.totalRevenue || 0).toFixed(
              2
            )}`,
          },
          {
            Metric: "Average Order Value",
            Value: `$${salesData.summary?.averageOrderValue || "0.00"}`,
          },
          {
            Metric: "Total Refunded",
            Value: `$${Number(salesData.summary?.totalRefunded || 0).toFixed(
              2
            )}`,
          },
          { Metric: "", Value: "" },
          { Metric: "ORDER TYPES", Value: "" },
          {
            Metric: "Delivery Orders",
            Value: salesData.summary?.deliveryOrders || 0,
          },
          {
            Metric: "Collection Orders",
            Value: salesData.summary?.collectionOrders || 0,
          },
          {
            Metric: "Pickup Orders",
            Value: salesData.summary?.pickupOrders || 0,
          },
          { Metric: "", Value: "" },
          { Metric: "PAYMENT METHODS", Value: "" },
          {
            Metric: "Cash Payments",
            Value: salesData.summary?.cashPayments || 0,
          },
          {
            Metric: "Card Payments",
            Value: salesData.summary?.cardPayments || 0,
          },
          {
            Metric: "Online Payments",
            Value: salesData.summary?.onlinePayments || 0,
          },
          {
            Metric: "Wallet Payments",
            Value: salesData.summary?.walletPayments || 0,
          },
          {
            Metric: "Gift Card Payments",
            Value: salesData.summary?.giftCardPayments || 0,
          },
          { Metric: "", Value: "" },
          { Metric: "TOTAL PAYMENTS BY METHOD", Value: "" },
          {
            Metric: "Total Cash",
            Value: `$${salesData.paymentsByMethod?.cash || "0.00"}`,
          },
          {
            Metric: "Total Card",
            Value: `$${salesData.paymentsByMethod?.card || "0.00"}`,
          },
          {
            Metric: "Total Wallet",
            Value: `$${salesData.paymentsByMethod?.wallet || "0.00"}`,
          },
          {
            Metric: "Total Gift Card",
            Value: `$${salesData.paymentsByMethod?.gift_card || "0.00"}`,
          },
          { Metric: "", Value: "" },
          { Metric: "REFUNDS", Value: "" },
          {
            Metric: "Total Refund Amount",
            Value: `$${salesData.totalRefunds?.total || "0.00"}`,
          },
          {
            Metric: "Cash Refunds",
            Value: `$${salesData.totalRefunds?.cash || "0.00"}`,
          },
          {
            Metric: "Card Refunds",
            Value: `$${salesData.totalRefunds?.card || "0.00"}`,
          },
          {
            Metric: "Wallet Refunds",
            Value: `$${salesData.totalRefunds?.wallet || "0.00"}`,
          },
          {
            Metric: "Gift Card Refunds",
            Value: `$${salesData.totalRefunds?.gift_card || "0.00"}`,
          },
          { Metric: "", Value: "" },
          {
            Metric: "Report Period",
            Value: salesData.summary?.period || "Last 7 days",
          },
          { Metric: "Generated On", Value: new Date().toLocaleString() },
        ];

        if (salesData.topItems && salesData.topItems.length > 0) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({ Metric: "TOP SELLING ITEMS", Value: "" });

          salesData.topItems.forEach((item, index) => {
            csvData.push({
              Metric: `${index + 1}. ${item.name}`,
              Value: `${item.quantity} sold - $${(
                item.totalRevenue || 0
              ).toFixed(2)}`,
            });
          });
        }

        if (salesData.topSellingItems && salesData.topSellingItems.length > 0) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({ Metric: "TOP SELLING ITEMS BY QUANTITY", Value: "" });

          salesData.topSellingItems.forEach((item, index) => {
            csvData.push({
              Metric: `${index + 1}. ${item.name}`,
              Value: `${item.quantitySold} sold - $${item.revenue}`,
            });
          });
        }

        if (
          salesData.frequentCustomers &&
          salesData.frequentCustomers.length > 0
        ) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({ Metric: "FREQUENT CUSTOMERS", Value: "" });

          salesData.frequentCustomers.forEach((customer, index) => {
            csvData.push({
              Metric: `${index + 1}. ${customer.name}`,
              Value: `${customer.orderCount} orders - $${customer.totalSpent}`,
            });
          });
        }

        if (salesData.popularItems && salesData.popularItems.length > 0) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({
            Metric: "POPULAR ITEMS BY UNIQUE CUSTOMERS",
            Value: "",
          });

          salesData.popularItems.forEach((item, index) => {
            csvData.push({
              Metric: `${index + 1}. ${item.name}`,
              Value: `${item.uniqueCustomers} customers - ${item.totalQuantity} sold`,
            });
          });
        }

        if (
          salesData.topSpendingCustomers &&
          salesData.topSpendingCustomers.length > 0
        ) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({ Metric: "TOP SPENDING CUSTOMERS", Value: "" });

          salesData.topSpendingCustomers.forEach((customer, index) => {
            csvData.push({
              Metric: `${index + 1}. ${customer.name}`,
              Value: `$${customer.totalSpent} - ${customer.orderCount} orders`,
            });
          });
        }

        if (salesData.dailyTrends && salesData.dailyTrends.length > 0) {
          csvData.push({ Metric: "", Value: "" }); // Empty row
          csvData.push({ Metric: "DAILY TRENDS", Value: "" });

          salesData.dailyTrends.forEach((day) => {
            csvData.push({
              Metric: day.date || "N/A",
              Value: `${day.orderCount || 0} orders - $${Number(
                day.totalRevenue || 0
              ).toFixed(2)}`,
            });
          });
        }
      } else if (Array.isArray(salesData)) {
        // Raw data format
        csvData = salesData;
      } else {
        // Generic object format
        csvData = [salesData];
      }

      const csv = new Parser().parse(csvData);
      await fs.writeFile(filepath, csv);

      logger.info(`📄 Generated CSV report: ${filename}`);
      return { filepath, filename };
    } catch (error) {
      logger.error("❌ Error generating CSV report:", error);
      throw error;
    }
  }

  async generateSalesReportExcel(salesData, reportType = "Sales Report") {
    try {
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `${reportType.replace(/ /g, "_")}_${timestamp}.xlsx`;
      const filepath = path.join(__dirname, "../../temp", filename);

      // Ensure temp directory exists
      await fs.mkdir(path.dirname(filepath), { recursive: true });

      const workbook = XLSX.utils.book_new();

      // Summary sheet
      if (salesData.summary) {
        const summaryData = [
          ["Metric", "Value"],
          ["Total Orders", salesData.summary?.totalOrders || 0],
          [
            "Total Revenue",
            `$${Number(salesData.summary?.totalRevenue || 0).toFixed(2)}`,
          ],
          [
            "Average Order Value",
            `$${salesData.summary?.averageOrderValue || "0.00"}`,
          ],
          [
            "Total Refunded",
            `$${Number(salesData.summary?.totalRefunded || 0).toFixed(2)}`,
          ],
          ["", ""], // Empty row
          ["ORDER TYPES", ""],
          ["Delivery Orders", salesData.summary?.deliveryOrders || 0],
          ["Collection Orders", salesData.summary?.collectionOrders || 0],
          ["Pickup Orders", salesData.summary?.pickupOrders || 0],
          ["Delivery %", `${salesData.summary?.deliveryPercentage || "0.0"}%`],
          [
            "Collection %",
            `${salesData.summary?.collectionPercentage || "0.0"}%`,
          ],
          ["", ""], // Empty row
          ["PAYMENT METHODS", ""],
          ["Cash Payments", salesData.summary?.cashPayments || 0],
          ["Card Payments", salesData.summary?.cardPayments || 0],
          ["Online Payments", salesData.summary?.onlinePayments || 0],
          ["Wallet Payments", salesData.summary?.walletPayments || 0],
          ["Gift Card Payments", salesData.summary?.giftCardPayments || 0],
          ["Cash %", `${salesData.summary?.cashPaymentPercentage || "0.0"}%`],
          ["Card %", `${salesData.summary?.cardPaymentPercentage || "0.0"}%`],
          [
            "Online %",
            `${salesData.summary?.onlinePaymentPercentage || "0.0"}%`,
          ],
          ["", ""], // Empty row
          ["TOTAL PAYMENTS BY METHOD", ""],
          ["Total Cash", `$${salesData.paymentsByMethod?.cash || "0.00"}`],
          ["Total Card", `$${salesData.paymentsByMethod?.card || "0.00"}`],
          ["Total Wallet", `$${salesData.paymentsByMethod?.wallet || "0.00"}`],
          [
            "Total Gift Card",
            `$${salesData.paymentsByMethod?.gift_card || "0.00"}`,
          ],
          ["", ""], // Empty row
          ["REFUNDS", ""],
          [
            "Total Refund Amount",
            `$${salesData.totalRefunds?.total || "0.00"}`,
          ],
          ["Cash Refunds", `$${salesData.totalRefunds?.cash || "0.00"}`],
          ["Card Refunds", `$${salesData.totalRefunds?.card || "0.00"}`],
          ["Wallet Refunds", `$${salesData.totalRefunds?.wallet || "0.00"}`],
          [
            "Gift Card Refunds",
            `$${salesData.totalRefunds?.gift_card || "0.00"}`,
          ],
          ["", ""], // Empty row
          ["Report Period", salesData.summary?.period || "Last 7 days"],
          ["Generated On", new Date().toLocaleString()],
        ];

        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

        // Top items sheet
        if (salesData.topItems && salesData.topItems.length > 0) {
          const itemsData = [
            ["Rank", "Item Name", "Quantity Sold", "Total Revenue"],
          ];
          salesData.topItems.forEach((item, index) => {
            itemsData.push([
              index + 1,
              item.name,
              item.quantity,
              `$${(item.totalRevenue || 0).toFixed(2)}`,
            ]);
          });

          const itemsSheet = XLSX.utils.aoa_to_sheet(itemsData);
          XLSX.utils.book_append_sheet(workbook, itemsSheet, "Top Items");
        }

        // Top selling items by quantity sheet
        if (salesData.topSellingItems && salesData.topSellingItems.length > 0) {
          const topSellingData = [
            ["Rank", "Item Name", "Quantity Sold", "Revenue", "Order Count"],
          ];
          salesData.topSellingItems.forEach((item) => {
            topSellingData.push([
              item.rank,
              item.name,
              item.quantitySold,
              `$${item.revenue}`,
              item.orderCount,
            ]);
          });

          const topSellingSheet = XLSX.utils.aoa_to_sheet(topSellingData);
          XLSX.utils.book_append_sheet(
            workbook,
            topSellingSheet,
            "Top Selling Items"
          );
        }

        // Frequent customers sheet
        if (
          salesData.frequentCustomers &&
          salesData.frequentCustomers.length > 0
        ) {
          const frequentCustomersData = [
            [
              "Rank",
              "Customer Name",
              "Order Count",
              "Total Spent",
              "Average Order Value",
            ],
          ];
          salesData.frequentCustomers.forEach((customer) => {
            frequentCustomersData.push([
              customer.rank,
              customer.name,
              customer.orderCount,
              `$${customer.totalSpent}`,
              `$${customer.averageOrderValue}`,
            ]);
          });

          const frequentCustomersSheet = XLSX.utils.aoa_to_sheet(
            frequentCustomersData
          );
          XLSX.utils.book_append_sheet(
            workbook,
            frequentCustomersSheet,
            "Frequent Customers"
          );
        }

        // Popular items sheet
        if (salesData.popularItems && salesData.popularItems.length > 0) {
          const popularItemsData = [
            [
              "Rank",
              "Item Name",
              "Unique Customers",
              "Total Quantity",
              "Revenue",
            ],
          ];
          salesData.popularItems.forEach((item) => {
            popularItemsData.push([
              item.rank,
              item.name,
              item.uniqueCustomers,
              item.totalQuantity,
              `$${item.revenue}`,
            ]);
          });

          const popularItemsSheet = XLSX.utils.aoa_to_sheet(popularItemsData);
          XLSX.utils.book_append_sheet(
            workbook,
            popularItemsSheet,
            "Popular Items"
          );
        }

        // Top spending customers sheet
        if (
          salesData.topSpendingCustomers &&
          salesData.topSpendingCustomers.length > 0
        ) {
          const topSpendingData = [
            [
              "Rank",
              "Customer Name",
              "Total Spent",
              "Order Count",
              "Average Order Value",
            ],
          ];
          salesData.topSpendingCustomers.forEach((customer) => {
            topSpendingData.push([
              customer.rank,
              customer.name,
              `$${customer.totalSpent}`,
              customer.orderCount,
              `$${customer.averageOrderValue}`,
            ]);
          });

          const topSpendingSheet = XLSX.utils.aoa_to_sheet(topSpendingData);
          XLSX.utils.book_append_sheet(
            workbook,
            topSpendingSheet,
            "Top Spending Customers"
          );
        }

        // Daily trends sheet
        if (salesData.dailyTrends && salesData.dailyTrends.length > 0) {
          const trendsData = [["Date", "Orders", "Revenue"]];
          salesData.dailyTrends.forEach((day) => {
            trendsData.push([
              day.date || "N/A",
              day.orderCount || 0,
              `$${Number(day.totalRevenue || 0).toFixed(2)}`,
            ]);
          });

          const trendsSheet = XLSX.utils.aoa_to_sheet(trendsData);
          XLSX.utils.book_append_sheet(workbook, trendsSheet, "Daily Trends");
        }
      } else {
        // Generic data sheet
        const dataSheet = XLSX.utils.json_to_sheet(
          Array.isArray(salesData) ? salesData : [salesData]
        );
        XLSX.utils.book_append_sheet(workbook, dataSheet, "Data");
      }

      XLSX.writeFile(workbook, filepath);

      logger.info(`📊 Generated Excel report: ${filename}`);
      return { filepath, filename };
    } catch (error) {
      logger.error("❌ Error generating Excel report:", error);
      throw error;
    }
  }

  async sendSalesReport(
    toEmail,
    salesData,
    reportType = "Sales Report",
    format = "excel"
  ) {
    try {
      if (!this.initialized) {
        throw new Error(
          "Email service not initialized. Please configure EMAIL_USER and EMAIL_PASSWORD in .env file."
        );
      }

      // Use default email if none provided
      const emailAddress = toEmail || this.defaultSalesReportEmail;

      // Validate email format
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(emailAddress)) {
        throw new Error(`Invalid email address: ${emailAddress}`);
      }

      // Generate the report file
      let reportFile;
      if (format.toLowerCase() === "csv") {
        reportFile = await this.generateSalesReportCSV(salesData, reportType);
      } else {
        reportFile = await this.generateSalesReportExcel(salesData, reportType);
      }

      // Prepare email content
      const emailSubject = `${reportType} - ${new Date().toLocaleDateString()}`;
      const emailBody = this.generateEmailBody(salesData, reportType);

      // Send email with attachment
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: emailAddress,
        subject: emailSubject,
        html: emailBody,
        attachments: [
          {
            filename: reportFile.filename,
            path: reportFile.filepath,
          },
        ],
      };

      const result = await this.transporter.sendMail(mailOptions);

      // Clean up temporary file
      try {
        await fs.unlink(reportFile.filepath);
      } catch (cleanupError) {
        logger.warn("⚠️ Could not clean up temporary file:", cleanupError);
      }

      logger.info(`📧 Sales report sent successfully to ${emailAddress}`);
      return {
        success: true,
        message: `Sales report sent successfully to ${emailAddress}`,
        messageId: result.messageId,
      };
    } catch (error) {
      logger.error("❌ Error sending sales report:", error);
      return {
        success: false,
        message: `Failed to send sales report: ${error.message}`,
      };
    }
  }

  generateEmailBody(salesData, reportType) {
    const currentDate = new Date().toLocaleDateString();

    let htmlBody = `
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; }
            .summary-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .summary-table th, .summary-table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            .summary-table th { background-color: #f2f2f2; }
            .footer { background-color: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; }
            .highlight { background-color: #e8f5e8; padding: 15px; border-radius: 5px; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>🍽️ FVK Restaurant</h1>
            <h2>${reportType}</h2>
            <p>Generated on ${currentDate}</p>
          </div>
          
          <div class="content">
            <div class="highlight">
              <h3>📊 Sales Summary</h3>
    `;

    if (salesData.summary) {
      htmlBody += `
              <table class="summary-table">
                <tr><th>Metric</th><th>Value</th></tr>
                <tr><td>Total Orders</td><td>${
                  salesData.summary?.totalOrders || 0
                }</td></tr>
                <tr><td>Total Revenue</td><td>$${Number(
                  salesData.summary?.totalRevenue || 0
                ).toFixed(2)}</td></tr>
                <tr><td>Average Order Value</td><td>$${
                  salesData.summary?.averageOrderValue || "0.00"
                }</td></tr>
                <tr><td>Report Period</td><td>${
                  salesData.summary?.period || "Last 7 days"
                }</td></tr>
              </table>
      `;

      if (salesData.topItems && salesData.topItems.length > 0) {
        htmlBody += `
            </div>
            
            <div class="highlight">
              <h3>🏆 Top Selling Items</h3>
              <table class="summary-table">
                <tr><th>Rank</th><th>Item</th><th>Quantity</th><th>Revenue</th></tr>
        `;

        salesData.topItems.slice(0, 5).forEach((item, index) => {
          htmlBody += `
                <tr>
                  <td>${index + 1}</td>
                  <td>${item.name}</td>
                  <td>${item.quantity}</td>
                  <td>$${(item.totalRevenue || 0).toFixed(2)}</td>
                </tr>
          `;
        });

        htmlBody += `</table>`;
      }
    }

    // Payment methods breakdown - moved outside salesData.summary check
    if (salesData.paymentsByMethod) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>💳 Total Payments by Method</h3>
            <table class="summary-table">
              <tr><th>Payment Method</th><th>Total Amount</th></tr>
              <tr><td>Cash</td><td>$${
                salesData.paymentsByMethod.cash || "0.00"
              }</td></tr>
              <tr><td>Card</td><td>$${
                salesData.paymentsByMethod.card || "0.00"
              }</td></tr>
              <tr><td>Wallet</td><td>$${
                salesData.paymentsByMethod.wallet || "0.00"
              }</td></tr>
              <tr><td>Gift Card</td><td>$${
                salesData.paymentsByMethod.gift_card || "0.00"
              }</td></tr>
            </table>
      `;
    }

    // Refunds breakdown - moved outside salesData.summary check
    if (salesData.totalRefunds) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>↩️ Total Refunds</h3>
            <table class="summary-table">
              <tr><th>Refund Type</th><th>Amount</th></tr>
              <tr><td><strong>Total Refunds</strong></td><td><strong>$${
                salesData.totalRefunds.total || "0.00"
              }</strong></td></tr>
              <tr><td>Cash Refunds</td><td>$${
                salesData.totalRefunds.cash || "0.00"
              }</td></tr>
              <tr><td>Card Refunds</td><td>$${
                salesData.totalRefunds.card || "0.00"
              }</td></tr>
              <tr><td>Wallet Refunds</td><td>$${
                salesData.totalRefunds.wallet || "0.00"
              }</td></tr>
              <tr><td>Gift Card Refunds</td><td>$${
                salesData.totalRefunds.gift_card || "0.00"
              }</td></tr>
            </table>
      `;
    }

    // Top selling items by quantity - moved outside salesData.summary check
    if (salesData.topSellingItems && salesData.topSellingItems.length > 0) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>📊 Top Selling Items (by Quantity)</h3>
            <table class="summary-table">
              <tr><th>Rank</th><th>Item</th><th>Quantity Sold</th><th>Revenue</th></tr>
      `;

      salesData.topSellingItems.slice(0, 5).forEach((item) => {
        htmlBody += `
              <tr>
                <td>${item.rank}</td>
                <td>${item.name}</td>
                <td>${item.quantitySold}</td>
                <td>$${item.revenue}</td>
              </tr>
        `;
      });

      htmlBody += `</table>`;
    }

    // Frequent customers - moved outside salesData.summary check
    if (salesData.frequentCustomers && salesData.frequentCustomers.length > 0) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>👥 Customer Frequently Ordered</h3>
            <table class="summary-table">
              <tr><th>Rank</th><th>Customer</th><th>Orders</th><th>Total Spent</th></tr>
      `;

      salesData.frequentCustomers.slice(0, 5).forEach((customer) => {
        htmlBody += `
              <tr>
                <td>${customer.rank}</td>
                <td>${customer.name}</td>
                <td>${customer.orderCount}</td>
                <td>$${customer.totalSpent}</td>
              </tr>
        `;
      });

      htmlBody += `</table>`;
    }

    // Popular items by unique customers - moved outside salesData.summary check
    if (salesData.popularItems && salesData.popularItems.length > 0) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>🌟 Popular Items (by Unique Customers)</h3>
            <table class="summary-table">
              <tr><th>Rank</th><th>Item</th><th>Unique Customers</th><th>Total Quantity</th></tr>
      `;

      salesData.popularItems.slice(0, 5).forEach((item) => {
        htmlBody += `
              <tr>
                <td>${item.rank}</td>
                <td>${item.name}</td>
                <td>${item.uniqueCustomers}</td>
                <td>${item.totalQuantity}</td>
              </tr>
        `;
      });

      htmlBody += `</table>`;
    }

    // Top spending customers - moved outside salesData.summary check
    if (
      salesData.topSpendingCustomers &&
      salesData.topSpendingCustomers.length > 0
    ) {
      htmlBody += `
          </div>
          
          <div class="highlight">
            <h3>💰 Top Spending Customers</h3>
            <table class="summary-table">
              <tr><th>Rank</th><th>Customer</th><th>Total Spent</th><th>Orders</th></tr>
      `;

      salesData.topSpendingCustomers.slice(0, 5).forEach((customer) => {
        htmlBody += `
              <tr>
                <td>${customer.rank}</td>
                <td>${customer.name}</td>
                <td>$${customer.totalSpent}</td>
                <td>${customer.orderCount}</td>
              </tr>
        `;
      });

      htmlBody += `</table>`;
    }

    htmlBody += `
            </div>
            
            <p><strong>📎 Detailed Report:</strong> Please find the complete sales report attached as an Excel/CSV file.</p>
            
            <p>This automated report was generated by the FVK Restaurant Management System.</p>
          </div>
          
          <div class="footer">
            <p>© 2025 FVK Restaurant | Automated Sales Reporting System</p>
            <p>For support, please contact your system administrator.</p>
          </div>
        </body>
      </html>
    `;

    return htmlBody;
  }

  async testEmailConfiguration() {
    try {
      if (!this.initialized) {
        return {
          success: false,
          message:
            "Email service not initialized. Please configure EMAIL_USER and EMAIL_PASSWORD in .env file.",
        };
      }

      const testResult = await this.transporter.verify();
      return {
        success: true,
        message: "Email configuration is working correctly!",
      };
    } catch (error) {
      return {
        success: false,
        message: `Email configuration test failed: ${error.message}`,
      };
    }
  }

  getDefaultSalesReportEmail() {
    return this.defaultSalesReportEmail;
  }
}

module.exports = EmailService;
