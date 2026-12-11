import express from "express";
import dotenv from "dotenv";
import OpenAI from "openai";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

function clean(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function cakePrompt(c) {
  return [
    "Create a beautiful, photorealistic bakery product photograph of ONE handmade celebration cake.",
    "Show the entire cake, centered on a simple cake board, three-quarter front view, soft natural studio light, refined editorial food photography.",
    "Cake shape: " + clean(c.shape, 80) + ". Cake size: " + clean(c.size, 100) + ".",
    "Sponge/base: " + clean(c.base, 80) + ". Filling concept: " + clean(c.filling, 80) + ".",
    "Outer finish: " + clean(c.finish, 80) + ", colour: " + clean(c.colour, 80) + ", texture: " + clean(c.texture, 80) + ".",
    "Decoration: " + clean(c.decor, 100) + ". Decoration colour: " + clean(c.decorColour, 100) + ".",
    "Occasion: " + clean(c.occasion, 80) + ". Guest count: " + Number(c.guests || 0) + ".",
    c.message ? `Include a small neat piped cake message reading exactly: "${clean(c.message, 45)}".` : "Do not add lettering or text.",
    c.extraNote ? "Additional design notes: " + clean(c.extraNote, 300) + "." : "",
    "Make it look like a realistic handmade cake that a skilled small artisan bakery could produce. Do not show people, hands, packaging, menus, multiple cakes, or watermarks.",
    "The result is a concept visualization, not a promise of exact edible details."
  ].filter(Boolean).join(" ");
}

app.post("/api/preview", async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: "AI preview is not configured yet. Add your OPENAI_API_KEY to the .env file and restart the server." });
  }
  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const result = await client.images.generate({
      model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare",
      prompt: cakePrompt(req.body || {}),
      size: "1024x1024",
      quality: "medium",
      output_format: "jpeg",
      output_compression: 85,
      n: 1
    });
    const image = result.data?.[0]?.b64_json;
    if (!image) throw new Error("The image service returned no image.");
    res.json({ image, mimeType: "image/jpeg" });
  } catch (error) {
    console.error("Preview generation error:", error.message);
    res.status(502).json({ error: "The AI preview could not be generated right now. Please try again in a moment." });
  }
});

app.post("/api/orders", async (req, res) => {
  const { contact = {}, cake = {} } = req.body || {};
  const name = clean(contact.name, 120);
  const email = clean(contact.email, 180);
  const phone = clean(contact.phone, 60);
  const eventDate = clean(contact.eventDate, 30);
  if (!name || !email || !phone || !eventDate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please provide your name, a valid email, phone number and event date." });
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    let orders = [];
    try { orders = JSON.parse(await fs.readFile(ORDERS_FILE, "utf8")); } catch {}
    const reference = "AURA-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const order = {
      reference, createdAt: new Date().toISOString(),
      contact: {
        name, email, phone, eventDate,
        fulfilment: clean(contact.fulfilment, 80),
        location: clean(contact.location, 180),
        note: clean(contact.contactNote, 1000)
      },
      cake: {
        occasion: clean(cake.occasion, 80), size: clean(cake.size, 120),
        shape: clean(cake.shape, 80), guests: Number(cake.guests || 0),
        base: clean(cake.base, 80), filling: clean(cake.filling, 80),
        finish: clean(cake.finish, 80), colour: clean(cake.colour, 80),
        texture: clean(cake.texture, 80), decor: clean(cake.decor, 120),
        decorColour: clean(cake.decorColour, 100), message: clean(cake.message, 45),
        extraNote: clean(cake.extraNote, 1000),
        aiPreviewGenerated: Boolean(cake.previewDataUrl)
      }
    };
    orders.push(order);
    await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2), { mode: 0o600 });
    res.status(201).json({ ok: true, reference });
  } catch (error) {
    console.error("Order save error:", error.message);
    res.status(500).json({ error: "We couldn't save your request. Please try again or contact Aura Cakes directly." });
  }
});

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "index.html"));
});
export default app;

if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`Aura Cakes running on port ${PORT}`);
  });
}
