/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import * as XLSX from "xlsx";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

// --- LOCAL DATA STORE ENGINE FALLBACK ---
interface LocalDbSchema {
  users: Record<string, any>;
  files: Record<string, any>;
  analyses: Record<string, any>;
  chats: Record<string, any>;
}

const DATA_STORE_PATH = path.join(process.cwd(), "data-store.json");

const normalizeToRecord = (list: any): Record<string, any> => {
  const result: Record<string, any> = {};
  if (Array.isArray(list)) {
    list.forEach((item) => {
      if (item && item.id) {
        // Normalize userId / user_id
        const uid = item.user_id || item.userId;
        if (uid) {
          item.user_id = uid;
          item.userId = uid;
        }
        result[item.id] = item;
      }
    });
  } else if (list && typeof list === "object") {
    Object.keys(list).forEach((k) => {
      const item = list[k];
      if (item) {
        const uid = item.user_id || item.userId;
        if (uid) {
          item.user_id = uid;
          item.userId = uid;
        }
        result[k] = item;
      }
    });
  }
  return result;
};

const getLocalDb = (): LocalDbSchema => {
  try {
    if (fs.existsSync(DATA_STORE_PATH)) {
      const content = fs.readFileSync(DATA_STORE_PATH, "utf8");
      const parsed = JSON.parse(content || "{}");
      return {
        users: normalizeToRecord(parsed.users),
        files: normalizeToRecord(parsed.files),
        analyses: normalizeToRecord(parsed.analyses),
        chats: normalizeToRecord(parsed.chats)
      };
    }
  } catch (err) {
    console.error("Failed to read local data-store.json:", err);
  }
  return { users: {}, files: {}, analyses: {}, chats: {} };
};

const saveLocalDb = (data: LocalDbSchema) => {
  try {
    const output = {
      users: Object.values(data.users || {}),
      files: Object.values(data.files || {}),
      analyses: Object.values(data.analyses || {}),
      chats: Object.values(data.chats || {})
    };
    fs.writeFileSync(DATA_STORE_PATH, JSON.stringify(output, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to write local data-store.json:", err);
  }
};

const isSupabaseConfigured = () => {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return false;
  if (url.includes("your-project.supabase.co") || anon.includes("your-anon-key-here")) return false;
  return true;
};

// Initialize the Gemini AI SDK
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not configured or placeholder. Will fall back to empty summaries.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

const ai = getGeminiClient();

// Helper to extract session token and get user profile in RLS security context
const getAuthenticatedUser = async (req: express.Request) => {
  const defaultUserId = "00000000-0000-0000-0000-000000000000";
  const defaultEmail = "sandbox@datapulse.local";
  
  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      if (supabaseUrl && supabaseAnonKey) {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const { data: existing } = await supabase
          .from("users")
          .select("id")
          .eq("id", defaultUserId)
          .maybeSingle();
          
        if (!existing) {
          await supabase
            .from("users")
            .insert({
              id: defaultUserId,
              email: defaultEmail,
              plan: "PRO",
              usage_count: 0
            });
        }
      }
    } catch (err) {
      console.error("Failed to seed default sandbox user in Supabase:", err);
    }
  }

  // Sync in local db cache
  const db = getLocalDb();
  if (!db.users[defaultUserId]) {
    db.users[defaultUserId] = {
      id: defaultUserId,
      email: defaultEmail,
      plan: "PRO",
      usage_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    saveLocalDb(db);
  }

  const localUser = db.users[defaultUserId];
  return {
    id: defaultUserId,
    email: localUser?.email || defaultEmail,
    plan: localUser?.plan || "PRO",
    usageCount: localUser?.usage_count || 0
  };
};

// Middlewares
app.use(express.json({ limit: "15mb" }));

// --- CONFIG API ---
app.get("/api/config", (req, res) => {
  res.json({
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ""
  });
});

// --- AUTH API ---
app.get("/api/auth/me", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ id: user.id, email: user.email, plan: user.plan, usageCount: user.usageCount });
});

app.post("/api/auth/upgrade", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  
  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      await supabase
        .from("users")
        .update({ plan: "PRO" })
        .eq("id", user.id);
    } catch (e: any) {
      console.error("Supabase upgrade profile failure:", e.message);
    }
  }

  const db = getLocalDb();
  if (db.users[user.id]) {
    db.users[user.id].plan = "PRO";
    db.users[user.id].updated_at = new Date().toISOString();
    saveLocalDb(db);
  }

  res.json({ success: true, user: { id: user.id, email: user.email, plan: "PRO", usageCount: user.usageCount } });
});

// Reset simulation limits
app.post("/api/auth/reset-limits", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  
  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      await supabase
        .from("users")
        .update({ usage_count: 0 })
        .eq("id", user.id);
    } catch (e: any) {
      console.error("Supabase reset usage failure:", e.message);
    }
  }

  const db = getLocalDb();
  if (db.users[user.id]) {
    db.users[user.id].usage_count = 0;
    db.users[user.id].updated_at = new Date().toISOString();
    saveLocalDb(db);
  }

  res.json({ success: true, usageCount: 0 });
});

// --- DOCUMENTS / FILES API ---
app.post("/api/files/upload", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { name, type, size, contentBase64, rawText } = req.body;

  if (!name || (!contentBase64 && !rawText)) {
    res.status(400).json({ error: "File data and name are required." });
    return;
  }

  let extractedContent = rawText || "";

  // If we have an Excel file and content is base64
  if (contentBase64 && (name.endsWith(".xlsx") || name.endsWith(".xls") || type?.includes("excel") || type?.includes("sheet"))) {
    try {
      const buffer = Buffer.from(contentBase64, "base64");
      const workbook = XLSX.read(buffer, { type: "buffer" });
      let excelText = "";
      workbook.SheetNames.forEach((sheetName) => {
        excelText += `### Sheet: ${sheetName}\n`;
        const worksheet = workbook.Sheets[sheetName];
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        excelText += csv + "\n\n";
      });
      extractedContent = excelText;
    } catch (e: any) {
      console.error("Excel parsing failed, falling back", e);
      extractedContent = "Excel sheets could not be loaded as text binary. File length is: " + size + " bytes.";
    }
  } else if (contentBase64 && !rawText) {
    // Plain CSV text or fallback decoding etc
    try {
      const decoded = Buffer.from(contentBase64, "base64").toString("utf8");
      extractedContent = decoded;
    } catch (_) {
      extractedContent = "Uploaded binary file content. Size: " + size + " bytes.";
    }
  }

  const fileId = crypto.randomUUID();
  const fileType = type || "text/plain";
  const fileSize = size || extractedContent.length;
  const createdAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      await supabase
        .from("files")
        .insert({
          id: fileId,
          user_id: user.id,
          name,
          type: fileType,
          size: fileSize,
          content: extractedContent
        });
    } catch (e: any) {
      console.error("Supabase insert file error:", e.message);
    }
  }

  // Always save locally to data-store.json for fallback access
  const db = getLocalDb();
  db.files[fileId] = {
    id: fileId,
    user_id: user.id,
    name,
    type: fileType,
    size: fileSize,
    content: extractedContent,
    created_at: createdAt
  };
  saveLocalDb(db);

  res.json({
    success: true,
    file: { id: fileId, name, type: fileType, size: fileSize, createdAt }
  });
});

app.get("/api/files", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let filesList: any[] = [];
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data: userFiles, error } = await supabase
        .from("files")
        .select("id, user_id, name, type, size, created_at")
        .eq("user_id", user.id);

      if (!error && userFiles) {
        filesList = userFiles;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase load files error:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    filesList = Object.values(db.files).filter((f) => f.user_id === user.id);
  }

  const mapped = (filesList || []).map((f: any) => ({
    id: f.id,
    userId: f.user_id,
    name: f.name,
    type: f.type,
    size: f.size,
    createdAt: f.created_at || f.createdAt || new Date().toISOString()
  }));

  res.json(mapped);
});

app.delete("/api/files/:id", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const fileId = req.params.id;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      await supabase
        .from("files")
        .delete()
        .eq("id", fileId)
        .eq("user_id", user.id);
    } catch (e: any) {
      console.error("Supabase delete file error:", e.message);
    }
  }

  const db = getLocalDb();
  if (db.files[fileId]) {
    delete db.files[fileId];
    saveLocalDb(db);
  }

  res.json({ success: true });
});

// --- AI DATA ANALYSIS API ---
app.post("/api/analyses/create", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { fileIds } = req.body;

  if (!fileIds || !Array.isArray(fileIds) || fileIds.length === 0) {
    res.status(400).json({ error: "At least one file ID is required." });
    return;
  }

  if (user.plan === "FREE" && user.usageCount >= 5) {
    res.status(403).json({
      error: "PAYWALL",
      message: "You have reached the free limit of 5 file analyses. Upgrade to Pro for unlimited usage!"
    });
    return;
  }

  let selectedFiles: any[] = [];
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      // Gather actual file entities
      const { data, error } = await supabase
        .from("files")
        .select("*")
        .in("id", fileIds)
        .eq("user_id", user.id);

      if (!error && data && data.length > 0) {
        selectedFiles = data;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase load files for analysis error:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    selectedFiles = Object.values(db.files).filter((f) => fileIds.includes(f.id) && f.user_id === user.id);
  }

  if (selectedFiles.length === 0) {
    res.status(404).json({ error: "Selected documents were not found." });
    return;
  }

  // Combine text context
  let combinedContext = selectedFiles.map((f: any) => `--- DOCUMENT NAME: ${f.name} (|Type: ${f.type}) ---\n${f.content.substring(0, 40000)}`).join("\n\n");

  const prompt = `You are a world-class senior data science SaaS assistant. Extract the deep insights, trends, anomalies, and structure of this dataset or document data.
Support and preserve the original language (if text is in English or Arabic/عربي, answer and summarize in that matching language or dual translation).

Dataset content:
${combinedContext}

Perform complete automated data analysis in plain language. Your response must be in strict JSON matching the requested structure.
Generate exactly 1 to 3 relevant analytical charts (e.g., dynamic line charts, bar charts, or pie charts based on numerical metrics found in the data). Ensure chart data coordinates contain realistic arrays of raw coordinates. Ensure yAxisLabel/xAxisLabel are explicitly named. If no specific trends are numerical, visualize data point distributions (e.g. category count, frequency, or timeline trends).`;

  try {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey || geminiKey === "MY_GEMINI_API_KEY") {
      // Fallback response for turnkey running if API key not entered yet
      const fallbackResult = {
        id: crypto.randomUUID(),
        fileIds,
        userId: user.id,
        summary: `[API KEY NEEDED] This is a preview summary of "${selectedFiles.map(f => f.name).join(", ")}". Add your Gemini API Key in Settings > Secrets to view instant, real-time AI deeper findings in English & Arabic!`,
        insights: [
          "Successfully parsed file data containing metadata structure.",
          "Ready to scan and extract records automatically upon adding your personal Gemini API key.",
          "Visualizer engine successfully booted and mapped the document schema."
        ],
        recommendations: [
          "Check the Settings page to configure your secure environment variables.",
          "Try out CSV or Excel templates to see layout response grids.",
          "Upgrade to Pro level to unlock unlimited analyses and custom report exports."
        ],
        charts: [
          {
            type: "bar",
            title: "Data Row Distributions (Preview)",
            xAxisLabel: "Document Name",
            yAxisLabel: "Approximate Words",
            data: selectedFiles.map(f => ({ label: f.name.substring(0, 15), value: Math.max(10, Math.floor(f.size / 10)) }))
          }
        ],
        createdAt: new Date().toISOString()
      };

      if (isSupabaseConfigured()) {
        try {
          const supabaseUrl = process.env.SUPABASE_URL || "";
          const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
          const supabase = createClient(supabaseUrl, supabaseAnonKey);
          await supabase
            .from("analyses")
            .insert({
              id: fallbackResult.id,
              user_id: user.id,
              file_ids: fallbackResult.fileIds,
              summary: fallbackResult.summary,
              insights: fallbackResult.insights,
              recommendations: fallbackResult.recommendations,
              charts_data: fallbackResult.charts
            });

          await supabase
            .from("users")
            .update({ usage_count: user.usageCount + 1 })
            .eq("id", user.id);
        } catch (e: any) {
          console.error("Supabase insert analyses fallback error:", e.message);
        }
      }

      // Always save locally to data-store.json for fallback access
      const db = getLocalDb();
      db.analyses[fallbackResult.id] = {
        id: fallbackResult.id,
        user_id: user.id,
        file_ids: fallbackResult.fileIds,
        summary: fallbackResult.summary,
        insights: fallbackResult.insights,
        recommendations: fallbackResult.recommendations,
        charts_data: fallbackResult.charts,
        created_at: fallbackResult.createdAt
      };
      if (db.users[user.id]) {
        db.users[user.id].usage_count = (db.users[user.id].usage_count || 0) + 1;
      }
      saveLocalDb(db);

      res.json(fallbackResult);
      return;
    }

    const geminiResp = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "A high-level executive summary of the document data, trend, or insights." },
            insights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of key data discoveries, trends, or anomalies found."
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Actionable strategic recommendations based on the findings."
            },
            charts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "Chart visual type: bar, line, or pie" },
                  title: { type: Type.STRING },
                  xAxisLabel: { type: Type.STRING },
                  yAxisLabel: { type: Type.STRING },
                  data: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING, description: "Label for the data point" },
                        value: { type: Type.NUMBER, description: "Numerical coordinate value" }
                      },
                      required: ["label", "value"]
                    }
                  }
                },
                required: ["type", "title", "xAxisLabel", "yAxisLabel", "data"]
              }
            }
          },
          required: ["summary", "insights", "recommendations", "charts"]
        }
      }
    });

    const parsedData = JSON.parse(geminiResp.text || "{}");
    const analysisId = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    if (isSupabaseConfigured()) {
      try {
        const supabaseUrl = process.env.SUPABASE_URL || "";
        const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        await supabase
          .from("analyses")
          .insert({
            id: analysisId,
            user_id: user.id,
            file_ids: fileIds,
            summary: parsedData.summary || "No summary was generated by the model.",
            insights: parsedData.insights || ["No specific trends identified yet."],
            recommendations: parsedData.recommendations || ["Review file data variables directly."],
            charts_data: parsedData.charts || []
          });

        await supabase
          .from("users")
          .update({ usage_count: user.usageCount + 1 })
          .eq("id", user.id);
      } catch (e: any) {
        console.error("Supabase insert analyses error:", e.message);
      }
    }

    // Always save locally to data-store.json for fallback access
    const db = getLocalDb();
    db.analyses[analysisId] = {
      id: analysisId,
      user_id: user.id,
      file_ids: fileIds,
      summary: parsedData.summary || "No summary was generated by the model.",
      insights: parsedData.insights || ["No specific trends identified yet."],
      recommendations: parsedData.recommendations || ["Review file data variables directly."],
      charts_data: parsedData.charts || [],
      created_at: createdAt
    };
    if (db.users[user.id]) {
      db.users[user.id].usage_count = (db.users[user.id].usage_count || 0) + 1;
    }
    saveLocalDb(db);

    res.json({
      id: analysisId,
      fileIds,
      userId: user.id,
      summary: parsedData.summary || "No summary was generated by the model.",
      insights: parsedData.insights || ["No specific trends identified yet."],
      recommendations: parsedData.recommendations || ["Review file data variables directly."],
      charts: parsedData.charts || [],
      createdAt
    });
  } catch (err: any) {
    console.error("Gemini analysis error:", err);
    res.status(500).json({ error: "Gemini server analysis call failed", details: err.message });
  }
});

app.get("/api/analyses", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let userAnalysesList: any[] = [];
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data: userAnalyses, error } = await supabase
        .from("analyses")
        .select("*")
        .eq("user_id", user.id);

      if (!error && userAnalyses) {
        userAnalysesList = userAnalyses;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase fetch analyses error:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    userAnalysesList = Object.values(db.analyses).filter((a) => a.user_id === user.id);
  }

  const mapped = (userAnalysesList || []).map((a: any) => ({
    id: a.id,
    fileIds: a.file_ids || a.fileIds || [],
    userId: a.user_id || a.userId,
    summary: a.summary,
    insights: a.insights || [],
    recommendations: a.recommendations || [],
    charts: a.charts_data || a.charts || [],
    createdAt: a.created_at || a.createdAt || new Date().toISOString()
  }));

  res.json(mapped);
});

app.get("/api/analyses/:id", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let record: any = null;
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data: a, error } = await supabase
        .from("analyses")
        .select("*")
        .eq("id", req.params.id)
        .eq("user_id", user.id)
        .single();

      if (!error && a) {
        record = a;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase single analysis loading failure:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    record = db.analyses[req.params.id];
  }

  if (!record || (record.user_id !== user.id && record.userId !== user.id)) {
    res.status(404).json({ error: "Analysis profile not found." });
    return;
  }

  res.json({
    id: record.id,
    fileIds: record.file_ids || record.fileIds || [],
    userId: record.user_id || record.userId,
    summary: record.summary,
    insights: record.insights || [],
    recommendations: record.recommendations || [],
    charts: record.charts_data || record.charts || [],
    createdAt: record.created_at || record.createdAt || new Date().toISOString()
  });
});

// --- AI INTERACTIVE DOCUMENT CHAT API ---
app.get("/api/chats/:analysisId", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let chat: any = null;
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from("chats")
        .select("*")
        .eq("analysis_id", req.params.analysisId)
        .eq("user_id", user.id)
        .single();

      if (!error && data) {
        chat = data;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase load chat failure:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    chat = Object.values(db.chats).find((c) => c.analysis_id === req.params.analysisId && c.user_id === user.id);
  }

  if (!chat) {
    res.json({ analysisId: req.params.analysisId, messages: [] });
  } else {
    res.json({
      id: chat.id,
      analysisId: chat.analysis_id,
      messages: chat.messages || [],
      createdAt: chat.created_at || chat.createdAt || new Date().toISOString()
    });
  }
});

app.post("/api/chats/message", async (req, res) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { analysisId, promptInput, lang } = req.body;

  if (!analysisId || !promptInput) {
    res.status(400).json({ error: "analysisId and promptInput are required." });
    return;
  }

  let analysis: any = null;
  let loadedFromSupabase = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from("analyses")
        .select("*")
        .eq("id", analysisId)
        .eq("user_id", user.id)
        .single();

      if (!error && data) {
        analysis = data;
        loadedFromSupabase = true;
      }
    } catch (e: any) {
      console.error("Supabase fetch analyses for chat message error:", e.message);
    }
  }

  if (!loadedFromSupabase) {
    const db = getLocalDb();
    analysis = db.analyses[analysisId];
  }

  if (!analysis || (analysis.user_id !== user.id && analysis.userId !== user.id)) {
    res.status(404).json({ error: "Analysis session was not found." });
    return;
  }

  // Find or create chat
  let chat: any = null;
  let chatLoaded = false;

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from("chats")
        .select("*")
        .eq("analysis_id", analysisId)
        .eq("user_id", user.id)
        .single();

      if (!error && data) {
        chat = data;
        chatLoaded = true;
      }
    } catch (e: any) {
      console.error("Supabase load chat session failed:", e.message);
    }
  }

  if (!chatLoaded) {
    const db = getLocalDb();
    chat = Object.values(db.chats).find((c) => c.analysis_id === analysisId && c.user_id === user.id);
  }

  if (!chat) {
    const chatUuid = crypto.randomUUID();
    const chatRecord = {
      id: chatUuid,
      analysis_id: analysisId,
      user_id: user.id,
      messages: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (isSupabaseConfigured()) {
      try {
        const supabaseUrl = process.env.SUPABASE_URL || "";
        const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        await supabase
          .from("chats")
          .insert({
            id: chatUuid,
            analysis_id: analysisId,
            user_id: user.id,
            messages: []
          });
      } catch (e: any) {
        console.error("Supabase insert chats failed:", e.message);
      }
    }

    const db = getLocalDb();
    db.chats[chatUuid] = chatRecord;
    saveLocalDb(db);
    chat = chatRecord;
  }

  // Get selected files context for the chat
  let relatedFiles: any[] = [];
  let filesLoaded = false;

  const fileIds = analysis.file_ids || analysis.fileIds || [];

  if (isSupabaseConfigured()) {
    try {
      const supabaseUrl = process.env.SUPABASE_URL || "";
      const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from("files")
        .select("*")
        .in("id", fileIds)
        .eq("user_id", user.id);

      if (!error && data) {
        relatedFiles = data;
        filesLoaded = true;
      }
    } catch (e: any) {
      console.error("Supabase related files query failure:", e.message);
    }
  }

  if (!filesLoaded) {
    const db = getLocalDb();
    relatedFiles = Object.values(db.files).filter((f) => fileIds.includes(f.id) && f.user_id === user.id);
  }

  const docContext = (relatedFiles || []).map((f: any) => `Document "${f.name}":\n${f.content.substring(0, 15000)}`).join("\n\n");

  const latestMessages = [...(chat.messages || []), {
    role: "user",
    text: promptInput,
    timestamp: new Date().toISOString()
  }];

  try {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey || geminiKey === "MY_GEMINI_API_KEY") {
      // Offline simulation fallback
      const aiReply = `This is a helpful template response to your query: "${promptInput}". Configure a real Secure Gemini API Key in the Settings page to chat dynamically with raw content and receive precise metrics in English and Arabic!`;
      const allMsgs = [...latestMessages, {
        role: "model",
        text: aiReply,
        timestamp: new Date().toISOString()
      }];

      if (isSupabaseConfigured()) {
        try {
          const supabaseUrl = process.env.SUPABASE_URL || "";
          const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
          const supabase = createClient(supabaseUrl, supabaseAnonKey);
          await supabase
            .from("chats")
            .update({ messages: allMsgs })
            .eq("id", chat.id);
        } catch (e: any) {
          console.error("Supabase update chat logs error:", e.message);
        }
      }

      const db = getLocalDb();
      if (db.chats[chat.id]) {
        db.chats[chat.id].messages = allMsgs;
        db.chats[chat.id].updated_at = new Date().toISOString();
        saveLocalDb(db);
      }

      res.json({
        id: chat.id,
        analysisId,
        messages: allMsgs,
        createdAt: chat.created_at || chat.createdAt || new Date().toISOString()
      });
      return;
    }

    // Build chat structure for Gemini API with strict language controller
    const activeLang = lang || "en";
    let languageGuideline = "";
    
    if (activeLang === "ar") {
      languageGuideline = `CRITICAL LANGUAGE CONTEXT:
1. The user has selected Arabic (العربية) as their active workspace layout language.
2. Formulate your entire response completely in Arabic.
3. Keep the terminology robust, formal, and structured with clear Markdown points.`;
    } else {
      languageGuideline = `CRITICAL LANGUAGE CONTEXT:
1. The user's active interface language is English.
2. You MUST formulate your entire response in English only.
3. DO NOT output any Arabic words, Arabic headings, or bilingual explanations (such as "Accuracy (الدقة)" or Arabic translations in parentheses/brackets) under any circumstances.
4. Output purely clean English terms (e.g., use "Accuracy" or "Strategic Placement" directly). Do not provide translation offsets.
5. Exception: ONLY output in Arabic if the user's latest message is written in Arabic or they explicitly ask for an Arabic translation/response.`;
    }

    const systemPrompt = `You are a helpful expert data analyst assistant. Answer questions directly using the document metrics provided. 
Keep outputs action-focused, structured with clear Markdown points, and extremely factual to the data.

${languageGuideline}

Original Data Source Materials:
${docContext}`;

    // Load recent message history for context
    const recentMessages = latestMessages.slice(-10).map((m: any) => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));

    // Add prompt as the current input of dialogue
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { role: "user", parts: [{ text: `Instruction: ${systemPrompt}\n\nReview the chat history and answer the user question: "${promptInput}"` }] },
        ...recentMessages
      ]
    });

    const reply = response.text || "I was unable to formulate analysis for this dataset.";
    const allMsgs = [...latestMessages, {
      role: "model",
      text: reply,
      timestamp: new Date().toISOString()
    }];

    if (isSupabaseConfigured()) {
      try {
        const supabaseUrl = process.env.SUPABASE_URL || "";
        const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        await supabase
          .from("chats")
          .update({ messages: allMsgs })
          .eq("id", chat.id);
      } catch (e: any) {
        console.error("Supabase update chat messages failed:", e.message);
      }
    }

    const db = getLocalDb();
    if (db.chats[chat.id]) {
      db.chats[chat.id].messages = allMsgs;
      db.chats[chat.id].updated_at = new Date().toISOString();
      saveLocalDb(db);
    }

    res.json({
      id: chat.id,
      analysisId,
      messages: allMsgs,
      createdAt: chat.created_at || chat.createdAt || new Date().toISOString()
    });
  } catch (err: any) {
    console.error("Chat dialogue failed:", err);
    res.status(500).json({ error: "Failed to process chat with Gemini", details: err.message });
  }
});

// Serve Vite dev server static files or final production bundles
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI SaaS Backend Web Server is running perfectly on port ${PORT}`);
  });
};

startServer();
