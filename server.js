import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { z } from "zod";

// ─── Configuration ───────────────────────────────────────────────
const {
  SHOPIFY_STORE_URL,    // e.g. "your-store.myshopify.com"
  SHOPIFY_ACCESS_TOKEN, // Admin API access token
  PORT = 3000,
} = process.env;

if (!SHOPIFY_STORE_URL || !SHOPIFY_ACCESS_TOKEN) {
  console.error("❌ Missing required environment variables:");
  console.error("   SHOPIFY_STORE_URL    – e.g. your-store.myshopify.com");
  console.error("   SHOPIFY_ACCESS_TOKEN – your Admin API access token");
  process.exit(1);
}

const API_VERSION = "2024-10";
const BASE_URL = `https://${SHOPIFY_STORE_URL}/admin/api/${API_VERSION}`;

// ─── Shopify API Helper ──────────────────────────────────────────
async function shopifyFetch(endpoint, method = "GET", body = null) {
  const url = `${BASE_URL}${endpoint}`;
  const options = {
    method,
    headers: {
      "X-Shopify-Access-Token": SHOPIFY_ACCESS_TOKEN,
      "Content-Type": "application/json",
    },
  };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url, options);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Shopify API ${res.status}: ${errText}`);
  }
  return res.json();
}

// ─── Create MCP Server ──────────────────────────────────────────
const server = new McpServer({
  name: "Shopify MCP Server",
  version: "1.0.0",
});

// ════════════════════════════════════════════════════════════════
//  PRODUCTS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_products",
  "List products from the Shopify store with optional filters",
  {
    limit: z.number().min(1).max(250).default(50).describe("Number of products to return (max 250)"),
    collection_id: z.string().optional().describe("Filter by collection ID"),
    product_type: z.string().optional().describe("Filter by product type"),
    status: z.enum(["active", "archived", "draft"]).optional().describe("Filter by status"),
  },
  async ({ limit, collection_id, product_type, status }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (collection_id) params.set("collection_id", collection_id);
    if (product_type) params.set("product_type", product_type);
    if (status) params.set("status", status);

    const data = await shopifyFetch(`/products.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.products, null, 2) }] };
  }
);

server.tool(
  "get_product",
  "Get detailed info about a specific product by ID",
  {
    product_id: z.string().describe("The Shopify product ID"),
  },
  async ({ product_id }) => {
    const data = await shopifyFetch(`/products/${product_id}.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.product, null, 2) }] };
  }
);

server.tool(
  "search_products",
  "Search products by title",
  {
    title: z.string().describe("Product title to search for"),
    limit: z.number().min(1).max(250).default(20).describe("Max results"),
  },
  async ({ title, limit }) => {
    const params = new URLSearchParams({ title, limit: String(limit) });
    const data = await shopifyFetch(`/products.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.products, null, 2) }] };
  }
);

server.tool(
  "count_products",
  "Get a count of products, optionally filtered",
  {
    product_type: z.string().optional().describe("Filter by product type"),
    status: z.enum(["active", "archived", "draft"]).optional().describe("Filter by status"),
  },
  async ({ product_type, status }) => {
    const params = new URLSearchParams();
    if (product_type) params.set("product_type", product_type);
    if (status) params.set("status", status);

    const data = await shopifyFetch(`/products/count.json?${params}`);
    return { content: [{ type: "text", text: `Product count: ${data.count}` }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  ORDERS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_orders",
  "List orders with optional filters",
  {
    limit: z.number().min(1).max(250).default(50).describe("Number of orders to return"),
    status: z.enum(["open", "closed", "cancelled", "any"]).default("any").describe("Order status filter"),
    financial_status: z.enum(["authorized", "pending", "paid", "partially_paid", "refunded", "voided", "partially_refunded", "any"]).optional().describe("Financial status filter"),
    fulfillment_status: z.enum(["shipped", "partial", "unshipped", "any", "unfulfilled"]).optional().describe("Fulfillment status filter"),
    created_at_min: z.string().optional().describe("Minimum creation date (ISO 8601)"),
    created_at_max: z.string().optional().describe("Maximum creation date (ISO 8601)"),
  },
  async ({ limit, status, financial_status, fulfillment_status, created_at_min, created_at_max }) => {
    const params = new URLSearchParams({ limit: String(limit), status });
    if (financial_status) params.set("financial_status", financial_status);
    if (fulfillment_status) params.set("fulfillment_status", fulfillment_status);
    if (created_at_min) params.set("created_at_min", created_at_min);
    if (created_at_max) params.set("created_at_max", created_at_max);

    const data = await shopifyFetch(`/orders.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.orders, null, 2) }] };
  }
);

server.tool(
  "get_order",
  "Get detailed info about a specific order",
  {
    order_id: z.string().describe("The Shopify order ID"),
  },
  async ({ order_id }) => {
    const data = await shopifyFetch(`/orders/${order_id}.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.order, null, 2) }] };
  }
);

server.tool(
  "count_orders",
  "Get a count of orders with optional filters",
  {
    status: z.enum(["open", "closed", "cancelled", "any"]).default("any").describe("Order status"),
    financial_status: z.string().optional().describe("Financial status filter"),
    created_at_min: z.string().optional().describe("Minimum creation date (ISO 8601)"),
    created_at_max: z.string().optional().describe("Maximum creation date (ISO 8601)"),
  },
  async ({ status, financial_status, created_at_min, created_at_max }) => {
    const params = new URLSearchParams({ status });
    if (financial_status) params.set("financial_status", financial_status);
    if (created_at_min) params.set("created_at_min", created_at_min);
    if (created_at_max) params.set("created_at_max", created_at_max);

    const data = await shopifyFetch(`/orders/count.json?${params}`);
    return { content: [{ type: "text", text: `Order count: ${data.count}` }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  CUSTOMERS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_customers",
  "List customers from the store",
  {
    limit: z.number().min(1).max(250).default(50).describe("Number of customers to return"),
    created_at_min: z.string().optional().describe("Minimum creation date (ISO 8601)"),
    updated_at_min: z.string().optional().describe("Minimum update date (ISO 8601)"),
  },
  async ({ limit, created_at_min, updated_at_min }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (created_at_min) params.set("created_at_min", created_at_min);
    if (updated_at_min) params.set("updated_at_min", updated_at_min);

    const data = await shopifyFetch(`/customers.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.customers, null, 2) }] };
  }
);

server.tool(
  "get_customer",
  "Get detailed info about a specific customer",
  {
    customer_id: z.string().describe("The Shopify customer ID"),
  },
  async ({ customer_id }) => {
    const data = await shopifyFetch(`/customers/${customer_id}.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.customer, null, 2) }] };
  }
);

server.tool(
  "search_customers",
  "Search customers by query string",
  {
    query: z.string().describe("Search query (email, name, etc.)"),
    limit: z.number().min(1).max(250).default(20).describe("Max results"),
  },
  async ({ query, limit }) => {
    const params = new URLSearchParams({ query, limit: String(limit) });
    const data = await shopifyFetch(`/customers/search.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.customers, null, 2) }] };
  }
);

server.tool(
  "count_customers",
  "Get a count of customers",
  {},
  async () => {
    const data = await shopifyFetch(`/customers/count.json`);
    return { content: [{ type: "text", text: `Customer count: ${data.count}` }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  INVENTORY
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_inventory_items",
  "List inventory items by their IDs",
  {
    ids: z.string().describe("Comma-separated list of inventory item IDs"),
    limit: z.number().min(1).max(250).default(50).describe("Max results"),
  },
  async ({ ids, limit }) => {
    const params = new URLSearchParams({ ids, limit: String(limit) });
    const data = await shopifyFetch(`/inventory_items.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.inventory_items, null, 2) }] };
  }
);

server.tool(
  "list_inventory_levels",
  "Get inventory levels for items or locations",
  {
    inventory_item_ids: z.string().optional().describe("Comma-separated inventory item IDs"),
    location_ids: z.string().optional().describe("Comma-separated location IDs"),
    limit: z.number().min(1).max(250).default(50).describe("Max results"),
  },
  async ({ inventory_item_ids, location_ids, limit }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (inventory_item_ids) params.set("inventory_item_ids", inventory_item_ids);
    if (location_ids) params.set("location_ids", location_ids);

    const data = await shopifyFetch(`/inventory_levels.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.inventory_levels, null, 2) }] };
  }
);

server.tool(
  "list_locations",
  "List all locations for the store",
  {},
  async () => {
    const data = await shopifyFetch(`/locations.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.locations, null, 2) }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  FULFILLMENTS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_fulfillments",
  "List fulfillments for a specific order",
  {
    order_id: z.string().describe("The order ID to get fulfillments for"),
  },
  async ({ order_id }) => {
    const data = await shopifyFetch(`/orders/${order_id}/fulfillments.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.fulfillments, null, 2) }] };
  }
);

server.tool(
  "get_fulfillment",
  "Get a specific fulfillment by ID",
  {
    order_id: z.string().describe("The order ID"),
    fulfillment_id: z.string().describe("The fulfillment ID"),
  },
  async ({ order_id, fulfillment_id }) => {
    const data = await shopifyFetch(`/orders/${order_id}/fulfillments/${fulfillment_id}.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.fulfillment, null, 2) }] };
  }
);

server.tool(
  "count_fulfillments",
  "Count fulfillments for an order",
  {
    order_id: z.string().describe("The order ID"),
  },
  async ({ order_id }) => {
    const data = await shopifyFetch(`/orders/${order_id}/fulfillments/count.json`);
    return { content: [{ type: "text", text: `Fulfillment count: ${data.count}` }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  SHIPPING
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_shipping_zones",
  "List all shipping zones configured in the store",
  {},
  async () => {
    const data = await shopifyFetch(`/shipping_zones.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.shipping_zones, null, 2) }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  REPORTS & ANALYTICS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_reports",
  "List available reports",
  {
    limit: z.number().min(1).max(250).default(50).describe("Max results"),
  },
  async ({ limit }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    const data = await shopifyFetch(`/reports.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.reports, null, 2) }] };
  }
);

server.tool(
  "get_report",
  "Get a specific report by ID",
  {
    report_id: z.string().describe("The report ID"),
  },
  async ({ report_id }) => {
    const data = await shopifyFetch(`/reports/${report_id}.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.report, null, 2) }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  COLLECTIONS
// ════════════════════════════════════════════════════════════════

server.tool(
  "list_collections",
  "List custom collections",
  {
    limit: z.number().min(1).max(250).default(50).describe("Max results"),
  },
  async ({ limit }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    const data = await shopifyFetch(`/custom_collections.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.custom_collections, null, 2) }] };
  }
);

server.tool(
  "list_smart_collections",
  "List smart (automated) collections",
  {
    limit: z.number().min(1).max(250).default(50).describe("Max results"),
  },
  async ({ limit }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    const data = await shopifyFetch(`/smart_collections.json?${params}`);
    return { content: [{ type: "text", text: JSON.stringify(data.smart_collections, null, 2) }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  STORE INFO
// ════════════════════════════════════════════════════════════════

server.tool(
  "get_shop",
  "Get general info about the Shopify store (name, domain, plan, etc.)",
  {},
  async () => {
    const data = await shopifyFetch(`/shop.json`);
    return { content: [{ type: "text", text: JSON.stringify(data.shop, null, 2) }] };
  }
);

// ════════════════════════════════════════════════════════════════
//  EXPRESS + SSE TRANSPORT
// ════════════════════════════════════════════════════════════════

const app = express();
const transports = {};

app.get("/sse", async (req, res) => {
  const transport = new SSEServerTransport("/messages", res);
  transports[transport.sessionId] = transport;
  
  res.on("close", () => {
    delete transports[transport.sessionId];
  });

  await server.connect(transport);
});

app.post("/messages", express.json(), async (req, res) => {
  const sessionId = req.query.sessionId;
  const transport = transports[sessionId];
  if (!transport) {
    return res.status(400).json({ error: "No active session found" });
  }
  await transport.handlePostMessage(req, res);
});

// Health check
app.get("/", (req, res) => {
  res.json({
    status: "ok",
    name: "Shopify MCP Server",
    version: "1.0.0",
    tools: 24,
    store: SHOPIFY_STORE_URL,
  });
});

app.listen(PORT, () => {
  console.log(`✅ Shopify MCP Server running on port ${PORT}`);
  console.log(`   Store: ${SHOPIFY_STORE_URL}`);
  console.log(`   SSE endpoint: http://localhost:${PORT}/sse`);
  console.log(`   Health check: http://localhost:${PORT}/`);
});
