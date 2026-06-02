/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { useAppTheme, ThemeProvider } from "./components/ThemeContext";
import { DataPulseLogo } from "./components/DataPulseLogo";
import { DocumentFile, UserPlan, AnalysisResult, ChatMessage, AnalyticsChart } from "./types";
import { AnalyticsCharts } from "./components/AnalyticsCharts";
import {
  Upload,
  FileText,
  BarChart3,
  MessageSquare,
  Trash2,
  Crown,
  Zap,
  Settings,
  LogOut,
  ArrowRight,
  Check,
  RefreshCw,
  Layers,
  Sparkles,
  Languages,
  Sun,
  Moon,
  Calendar,
  HelpCircle,
  Eye,
  Download,
  Terminal,
  FileSpreadsheet,
  AlertTriangle,
  ChevronRight,
  ShieldCheck,
  Activity
} from "lucide-react";

function SaaSAppContent() {
  const {
    mode,
    toggleMode,
    lang,
    toggleLang,
    translate,
    userToken,
    userProfile,
    loginUser,
    logoutUser,
    updateUserProfile,
    apiConnected
  } = useAppTheme();

  // Route / screen management states
  const [currentScreen, setCurrentScreen] = useState<"landing" | "auth" | "dashboard" | "analysis" | "settings">("landing");
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot" | "verification">("login");
  
  // Auth inputs
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccessMessage, setAuthSuccessMessage] = useState("");

  // Library / File states
  const [fileList, setFileList] = useState<DocumentFile[]>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [manualTextTitle, setManualTextTitle] = useState("");
  const [manualTextBody, setManualTextBody] = useState("");
  const [showManualPaste, setShowManualPaste] = useState(false);

  // Analysis history & active analyses states
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");

  // Interactive Document Q&A Chat logs
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Centralized Authenticated Network Proxy
  const apiFetch = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...(options.headers || {}),
    } as Record<string, string>;

    if (userToken) {
      headers["Authorization"] = `Bearer ${userToken}`;
    }

    return fetch(url, {
      ...options,
      headers
    });
  };

  // Automated protected route redirect supervisor
  useEffect(() => {
    // Auth screen is disabled, go direct to dashboard
    if (currentScreen === "auth") {
      setCurrentScreen("dashboard");
    }
  }, [currentScreen]);

  // Load standard dashboard items with secure per-user database context
  const loadDashboardData = async () => {
    if (!userToken) return;
    try {
      const filesResp = await apiFetch(`/api/files`);
      if (filesResp.ok) {
        const filesData = await filesResp.json();
        setFileList(filesData);
      }
      
      const analysesResp = await apiFetch(`/api/analyses`);
      if (analysesResp.ok) {
        const analysesData = await analysesResp.json();
        setAnalyses(analysesData);
      }
    } catch (e) {
      console.error("Failed loading dashboard lists", e);
    }
  };

  useEffect(() => {
    if (userToken) {
      loadDashboardData();
    }
  }, [userToken]);

  // Handle active analysis change
  useEffect(() => {
    if (activeAnalysisId) {
      apiFetch(`/api/analyses/${activeAnalysisId}`)
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error("Analysis not found");
        })
        .then((data) => {
          setActiveAnalysis(data);
          loadChatHistory(activeAnalysisId);
        })
        .catch((e) => console.error(e));
    } else {
      setActiveAnalysis(null);
      setChatMessages([]);
    }
  }, [activeAnalysisId]);

  // Scroll chat bottom index
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const loadChatHistory = async (analysisId: string) => {
    try {
      const resp = await apiFetch(`/api/chats/${analysisId}`);
      if (resp.ok) {
        const data = await resp.json();
        setChatMessages(data.messages || []);
      }
    } catch (e) {
      console.error("Chat loading error", e);
    }
  };

  // Dynamic Supabase Auth Pages Execution Flow
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccessMessage("");
    
    const { getSupabase } = await import("./lib/supabaseClient");
    const supabase = getSupabase();
    if (!supabase) {
      setAuthError("Database Client not initialized yet.");
      return;
    }

    if (!emailInput) {
      setAuthError("Please fill out your email address.");
      return;
    }

    if (authMode !== "forgot" && !passwordInput) {
      setAuthError("Please fill out your password.");
      return;
    }

    const getFriendlyAuthError = (msg: string) => {
      if (
        msg.toLowerCase().includes("rate limit") ||
        msg.toLowerCase().includes("limit exceeded") ||
        msg.toLowerCase().includes("too many requests") ||
        msg.toLowerCase().includes("sms_limit_exceeded")
      ) {
        return "⚠️ Email rate limit exceeded.\n\nSince Supabase enforces strict free-tier throttling (usually 3 emails per hour), you can instantly bypass this by turning off SignUp Confirmations in your Supabase Dashboard:\n\n1. Go to Supabase Console -> Authentication -> Providers -> Email.\n2. Turn OFF 'Confirm email'.\n3. Click Save.\n\nThis disables email verification, allowing you to sign up and login instantly! Alternatively, please use the 'Access sandbox with Demo User' option below to access the workspace immediately.";
      }
      return msg;
    };

    try {
      if (authMode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailInput,
          password: passwordInput
        });
        if (error) {
          setAuthError(getFriendlyAuthError(error.message));
          return;
        }
        if (data.session) {
          loginUser(data.session.access_token, {
            id: data.user.id,
            email: data.user.email || "",
            plan: "FREE",
            usageCount: 0
          });
          setCurrentScreen("dashboard");
          setEmailInput("");
          setPasswordInput("");
        }
      } else if (authMode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email: emailInput,
          password: passwordInput,
          options: {
            data: {
              full_name: emailInput.split("@")[0]
            }
          }
        });
        if (error) {
          setAuthError(getFriendlyAuthError(error.message));
          return;
        }
        
        if (data.session) {
          loginUser(data.session.access_token, {
            id: data.user.id,
            email: data.user.email || "",
            plan: "FREE",
            usageCount: 0
          });
          setCurrentScreen("dashboard");
          setEmailInput("");
          setPasswordInput("");
        } else {
          // Redirect to a friendly verification notice view
          setAuthMode("verification");
        }
      } else if (authMode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(emailInput, {
          redirectTo: window.location.origin
        });
        if (error) {
          setAuthError(getFriendlyAuthError(error.message));
          return;
        }
        setAuthSuccessMessage("A password reset link has been dispatched to your email address!");
      }
    } catch (err: any) {
      setAuthError(getFriendlyAuthError(err.message || "An authentication transaction error took place."));
    }
  };

  // Demo Sign In
  const handleDemoMode = async () => {
    setAuthError("");
    const { getSupabase } = await import("./lib/supabaseClient");
    const supabase = getSupabase();
    if (!supabase) {
      // Offline fallback demo
      loginUser("user_demo", {
        id: "user_demo",
        email: "demo@example.com",
        plan: UserPlan.FREE,
        usageCount: 2
      });
      setCurrentScreen("dashboard");
      return;
    }

    // Try standard fallback sign in on development databases
    const { data, error } = await supabase.auth.signInWithPassword({
      email: "demo@example.com",
      password: "password123"
    });

    if (error) {
      // Seamlessly auto-register on development systems
      const { data: regData, error: regError } = await supabase.auth.signUp({
        email: "demo@example.com",
        password: "password123",
        options: { data: { full_name: "Demo User" } }
      });
      if (regError) {
        // Fallback to local sandbox demo instead of throwing error when rate-limited or configuration triggers block
        console.warn("Demo auto-register failed on Supabase, falling back to local simulation:", regError.message);
        loginUser("user_demo", {
          id: "user_demo",
          email: "demo@example.com",
          plan: UserPlan.FREE,
          usageCount: 2
        });
        setCurrentScreen("dashboard");
        return;
      }
      if (regData.session) {
        loginUser(regData.session.access_token, {
          id: regData.user.id,
          email: regData.user.email || "",
          plan: "FREE",
          usageCount: 0
        });
        setCurrentScreen("dashboard");
      } else {
        // Fallback to offline demo mode directly instead of blocking with verification notice
        loginUser("user_demo", {
          id: "user_demo",
          email: "demo@example.com",
          plan: UserPlan.FREE,
          usageCount: 2
        });
        setCurrentScreen("dashboard");
      }
    } else if (data?.session) {
      loginUser(data.session.access_token, {
        id: data.user.id,
        email: data.user.email || "",
        plan: "FREE",
        usageCount: 0
      });
      setCurrentScreen("dashboard");
    }
  };

  // Upgrade Plan
  const handleUpgradeToPro = async () => {
    if (!userProfile) {
      alert(lang === "ar" ? "يرجى تسجيل الدخول للترقية." : "Please sign in to upgrade.");
      return;
    }

    try {
      const resp = await apiFetch(`/api/auth/upgrade`, { method: "POST" });
      if (resp.ok) {
        const data = await resp.json();
        updateUserProfile(data.user);
        alert(lang === "ar" ? "تم الترقية إلى الباقة الاحترافية بنجاح!" : "Successfully upgraded to Pro Plan!");
      } else {
        alert(lang === "ar" ? "حدث خطأ أثناء ترقية الحساب." : "An error occurred during account upgrade.");
      }
    } catch (e) {
      console.error("Upgrade error", e);
      alert(lang === "ar" ? "فشل الاتصال بالخادم لترقية الحساب." : "Failed to connect to server for account upgrade.");
    }
  };

  // Reset analytical limiters
  const handleResetLimits = async () => {
    try {
      const resp = await apiFetch(`/api/auth/reset-limits`, { method: "POST" });
      if (resp.ok) {
        const data = await resp.json();
        if (userProfile) {
          updateUserProfile({ ...userProfile, usageCount: 0 });
        }
        alert(translate("resetSucceed"));
      }
    } catch (e) {
      console.error("Reset limits error", e);
    }
  };

  // File Upload Operations (Drag & Drop handlers)
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDropFiles = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await uploadFileList(Array.from(files));
    }
  };

  const handleFileSelectInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await uploadFileList(Array.from(files));
    }
  };

  // Core uploader flow
  const uploadFileList = async (files: File[]) => {
    setUploadProgress(10);
    setUploadStatus("Scanning selected datasets...");

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus(`Processing file ${i + 1} of ${files.length}: "${file.name}"...`);
      setUploadProgress(Math.min(90, Math.round(((i + 0.2) / files.length) * 100)));

      try {
        // Base64 conversion
        const base64Data = await convertFileToBase64(file);
        const textFallback = await parseLocalTextContent(file);

        const uploadBody = {
          name: file.name,
          type: file.type || getFileMimeFromName(file.name),
          size: file.size,
          contentBase64: base64Data,
          rawText: textFallback
        };

        const resp = await apiFetch(`/api/files/upload`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(uploadBody)
        });

        if (!resp.ok) {
          const errData = await resp.json();
          alert(`Failed upload for ${file.name}: ${errData.error}`);
        }
      } catch (err: any) {
        console.error("Upload process error", err);
        alert(`Error processing ${file.name}: ${err?.message || "Format unsupported"}`);
      }
    }

    setUploadProgress(100);
    setUploadStatus("Files uploaded successfully!");
    setTimeout(() => {
      setUploadProgress(null);
      setUploadStatus("");
    }, 2000);

    // Refresh dashboard library
    loadDashboardData();
  };

  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const base64 = reader.result.split(",")[1];
          resolve(base64);
        } else {
          reject(new Error("File empty"));
        }
      };
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
    });
  };

  // Pure Client-side text parsing helper for CSV and PDFs binary characters
  const parseLocalTextContent = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          // If CSV/JSON/Text - keep exact content
          if (file.name.endsWith(".csv") || file.name.endsWith(".txt") || file.name.endsWith(".json")) {
            resolve(reader.result);
          } else if (file.name.endsWith(".pdf")) {
            // PDF simple ASCII characters extraction fallback
            const cleanText = reader.result
              .replace(/[^\x20-\x7E\s\u0600-\u06FF]/g, "") // support English & Arabic characters
              .replace(/\s+/g, " ")
              .substring(0, 15000);
            resolve(cleanText || "Decoded PDF structure content.");
          } else {
            resolve("");
          }
        } else {
          resolve("");
        }
      };
      reader.readAsText(file);
    });
  };

  const getFileMimeFromName = (name: string): string => {
    if (name.endsWith(".csv")) return "text/csv";
    if (name.endsWith(".xlsx")) return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    if (name.endsWith(".xls")) return "application/vnd.ms-excel";
    if (name.endsWith(".pdf")) return "application/pdf";
    if (name.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    return "text/plain";
  };

  // Create manual paste mock doc
  const handleManualPasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTextTitle || !manualTextBody) {
      alert("Please provide both a dataset title name and data values.");
      return;
    }

    try {
      const uploadBody = {
        name: manualTextTitle.toLowerCase().endsWith(".csv") ? manualTextTitle : `${manualTextTitle}.csv`,
        type: "text/csv",
        size: manualTextBody.length,
        rawText: manualTextBody
      };

      const resp = await apiFetch(`/api/files/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uploadBody)
      });

      if (resp.ok) {
        setManualTextTitle("");
        setManualTextBody("");
        setShowManualPaste(false);
        loadDashboardData();
        alert(lang === "ar" ? "تمت إضافة البيانات بنجاح!" : "Dataset successfully registered!");
      }
    } catch (e) {
      console.error(e);
    }
  };

  // File Deletion
  const handleDeleteFile = async (id: string) => {
    if (!confirm(lang === "ar" ? "هل أنت متأكد من حذف هذا الملف وتحليلاته؟" : "Are you sure you want to delete this file and all its calculations?")) return;
    try {
      const resp = await apiFetch(`/api/files/${id}`, { method: "DELETE" });
      if (resp.ok) {
        setFileList((prev) => prev.filter((f) => f.id !== id));
        setSelectedFileIds((prev) => prev.filter((fid) => fid !== id));
        loadDashboardData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Checklist multi-select action
  const toggleFileSelection = (id: string) => {
    setSelectedFileIds((prev) =>
      prev.includes(id) ? prev.filter((fid) => fid !== id) : [...prev, id]
    );
  };

  // Launch AI Document Analysis Action
  const handleLaunchAnalysis = async () => {
    if (selectedFileIds.length === 0) {
      alert(lang === "ar" ? "يرجى تحديد ملف واحد على الأقل للتحليل." : "Please select at least one file to analyze.");
      return;
    }

    setIsAnalysing(true);
    setAnalysisError("");

    try {
      const resp = await apiFetch(`/api/analyses/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileIds: selectedFileIds })
      });
      const data = await resp.json();

      if (!resp.ok) {
        if (data.error === "PAYWALL") {
          setAnalysisError("PAYWALL");
        } else {
          setAnalysisError(data.error || "An error occurred during metrics extraction.");
        }
        setIsAnalysing(false);
        return;
      }

      // Succeeded! Add analysis item
      setAnalyses((prev) => [data, ...prev]);
      setActiveAnalysisId(data.id);
      setCurrentScreen("analysis");
      setSelectedFileIds([]); // empty selection
    } catch (e) {
      setAnalysisError("Communication error with server analyzer.");
    } finally {
      setIsAnalysing(false);
    }
  };

  // Dynamic chat dialog submission
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeAnalysisId) return;

    const userMessage = chatInput.trim();
    setChatInput("");
    setChatLoading(true);

    // Prompt insert client state
    setChatMessages((prev) => [
      ...prev,
      { role: "user", text: userMessage, timestamp: new Date().toISOString() }
    ]);

    try {
      const resp = await apiFetch(`/api/chats/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId: activeAnalysisId, promptInput: userMessage, lang })
      });
      const data = await resp.json();
      if (resp.ok) {
        setChatMessages(data.messages || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setChatLoading(false);
    }
  };

  // Document report exports
  const triggerPrintReport = () => {
    if (!activeAnalysis) return;

    const isArabic = lang === "ar";
    
    // Create an elegant loader overlay with pristine styling to hide any layout shift transition
    const overlay = document.createElement("div");
    overlay.style.position = "fixed";
    overlay.style.top = "0";
    overlay.style.left = "0";
    overlay.style.width = "100vw";
    overlay.style.height = "100vh";
    overlay.style.backgroundColor = "rgba(15, 23, 42, 0.98)"; // Deep premium slate
    overlay.style.zIndex = "999999";
    overlay.style.display = "flex";
    overlay.style.flexDirection = "column";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.color = "#ffffff";
    overlay.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    overlay.style.boxSizing = "border-box";
    overlay.id = "pdf-loading-overlay";

    overlay.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; gap: 20px; text-align: center; padding: 24px;">
        <div style="width: 50px; height: 50px; border: 4px solid #1e293b; border-top: 4px solid #10b981; border-radius: 50%; animation: pdfSpin 1s linear infinite;"></div>
        <div>
          <h3 style="margin: 0; font-size: 18px; font-weight: 700; color: #ffffff; letter-spacing: -0.02em;">
            ${isArabic ? "جاري بناء وتحميل التقرير التنفيذي PDF" : "Generating Automated Executive PDF Report"}
          </h3>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #94a3b8; line-height: 1.5;">
            ${isArabic ? "يرجى الانتظار ثانية واحدة، يتم الآن رسم البيانات وتصدير الملف فائق الوضوح..." : "Please wait. Rendering canvas coordinates and vector analytics..."}
          </p>
        </div>
      </div>
      <style>
        @keyframes pdfSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      </style>
    `;
    document.body.appendChild(overlay);

    // Create an elegant high-fidelity offscreen report node
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.top = "0";
    container.style.left = "0";
    container.style.width = "820px";
    container.style.zIndex = "99"; // Under loading overlay but in active viewport to maximize html2canvas rendering accuracy
    container.style.backgroundColor = "#ffffff";
    container.style.color = "#0f172a";
    container.style.padding = "45px";
    container.style.boxSizing = "border-box";
    container.dir = isArabic ? "rtl" : "ltr";

    // Set gorgeous styles, system-optimized Arabic/Latin fonts, and borders
    container.innerHTML = `
      <style>
        .pdf-report-body {
          font-family: ${isArabic ? "'Cairo', 'Tahoma', 'Segoe UI', sans-serif" : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif"};
          line-height: 1.6;
        }
        .pdf-mono {
          font-family: monospace;
        }
      </style>
      <div class="pdf-report-body bg-white text-slate-900">
        <!-- Letterhead Branding -->
        <div class="flex justify-between items-start border-b-2 border-slate-100 pb-6 mb-8" style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f1f5f9; padding-bottom: 24px; margin-bottom: 32px;">
          <div>
            <div class="flex items-center gap-2 mb-3" style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
              <svg viewBox="0 0 100 100" class="h-8 w-8" fill="none" xmlns="http://www.w3.org/2000/svg" style="height: 32px; width: 32px;">
                <circle cx="65" cy="28" r="9" fill="#10B981" />
                <path d="M 22 72 L 44 44 L 66 72 L 88 52" stroke="#10b981" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="22" cy="72" r="5" fill="#ffffff" stroke="#10b981" stroke-width="3" />
                <circle cx="88" cy="52" r="5" fill="#ffffff" stroke="#10b981" stroke-width="3" />
              </svg>
              <span class="font-extrabold text-lg tracking-tight text-slate-900" style="font-size: 18px; font-weight: 800; color: #0f172a;">
                DataPulse <span style="color: #10b981;">AI</span>
              </span>
            </div>
            <h1 class="text-2xl font-black text-slate-900 tracking-tight leading-normal" style="font-size: 24px; font-weight: 900; color: #0f172a; margin: 4px 0;">
              ${isArabic ? "تقرير معالجة البيانات التنفيذي" : "Executive AI Data Analytics Report"}
            </h1>
            <p class="text-[11px] text-slate-400 pdf-mono mt-1" style="font-size: 11px; color: #94a3b8; font-family: monospace;">ID Ref: ${activeAnalysis.id}</p>
          </div>
          <div class="text-right pdf-mono text-[11px] text-slate-500 space-y-1" style="text-align: ${isArabic ? "left" : "right"}; line-height: 1.5; font-size: 11px; color: #64748b;">
            <p><strong class="text-slate-700 font-semibold" style="color: #334155;">${isArabic ? "تاريخ التقرير:" : "Generated Date:"}</strong> ${new Date(activeAnalysis.createdAt).toLocaleString(isArabic ? "ar-EG" : "en-US")}</p>
            <p><strong class="text-slate-700 font-semibold" style="color: #334155;">${isArabic ? "بواسطة المساعد:" : "AI Model:"}</strong> Gemini-3.5-flash</p>
            <p><strong class="text-slate-700 font-semibold" style="color: #334155;">${isArabic ? "التصنيف:" : "Classification:"}</strong> Confidential Brief</p>
          </div>
        </div>

        <!-- Executive Summary Box -->
        <div class="bg-slate-50 border border-slate-150 rounded-2xl p-6 mb-8" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; margin-bottom: 32px; border-${isArabic ? "right" : "left"}: 4px solid #10b981;">
          <h3 class="font-bold text-base text-slate-900 mb-3 flex items-center gap-2" style="font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
            <span>✨</span>
            <span>${isArabic ? "الملخص التنفيذي ورؤية الذكاء الاصطناعي" : "Executive Summary & AI Findings"}</span>
          </h3>
          <p class="text-[13px] leading-relaxed text-slate-800 whitespace-pre-line text-justify" style="font-size: 13px; line-height: 1.625; text-align: justify; color: #334155;">
            ${activeAnalysis.summary}
          </p>
        </div>

        <!-- Highlights Side-by-Side Grid layout -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; margin-bottom: 32px;">
          <!-- Left: Key Insights -->
          <div class="border border-slate-200 rounded-2xl p-6 bg-white" style="border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; background-color: #ffffff;">
            <h3 class="font-bold text-xs uppercase tracking-wider text-emerald-600 mb-4 border-b border-slate-100 pb-2" style="font-size: 12px; color: #059669; font-weight: 700; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; margin-bottom: 16px; letter-spacing: 0.05em;">
              🔍 ${isArabic ? "أبرز الملاحظات والأنماط المكتشفة" : "Key Insights & Anomalies"}
            </h3>
            <ul class="space-y-3 text-xs text-slate-700 leading-relaxed" style="list-style-type: none; padding: 0; margin: 0;">
              ${activeAnalysis.insights.map(ins => `
                <li class="flex gap-2" style="display: flex; gap: 8px; margin-bottom: 12px; font-size: 12px; line-height: 1.5; color: #334155;">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" style="width: 6px; height: 6px; border-radius: 50%; background-color: #10b981; margin-top: 6px; flex-shrink: 0;"></span>
                  <span>${ins}</span>
                </li>
              `).join('')}
            </ul>
          </div>

          <!-- Right: Strategic Recommendations -->
          <div class="border border-slate-200 rounded-2xl p-6 bg-white" style="border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; background-color: #ffffff;">
            <h3 class="font-bold text-xs uppercase tracking-wider text-indigo-600 mb-4 border-b border-slate-100 pb-2" style="font-size: 12px; color: #4f46e5; font-weight: 700; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; margin-bottom: 16px; letter-spacing: 0.05em;">
              💡 ${isArabic ? "التوصيات والخطوات الإستراتيجية" : "Strategic Action Advice"}
            </h3>
            <ul class="space-y-3 text-xs text-slate-700 leading-relaxed" style="list-style-type: none; padding: 0; margin: 0;">
              ${activeAnalysis.recommendations.map(rec => `
                <li class="flex gap-2" style="display: flex; gap: 8px; margin-bottom: 12px; font-size: 12px; line-height: 1.5; color: #334155;">
                  <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" style="width: 6px; height: 6px; border-radius: 50%; background-color: #6366f1; margin-top: 6px; flex-shrink: 0;"></span>
                  <span>${rec}</span>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>

        <!-- Telemetry Data & Visualizations (Direct mapping layout) -->
        ${(activeAnalysis.charts && activeAnalysis.charts.length > 0) ? `
          <div class="mt-8 border-t border-slate-200 pt-8" style="margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 32px;">
            <h3 class="font-bold text-sm uppercase tracking-wide text-slate-900 mb-6 flex items-center gap-2" style="font-size: 14px; font-weight: 700; color: #011627; margin-bottom: 24px; display: flex; align-items: center; gap: 8px;">
              📊 <span>${isArabic ? "الرسوم البيانية وجداول البيانات التحليلية" : "Dataset Telemetries & Charts Mapping"}</span>
            </h3>
            <div style="display: flex; flex-direction: column; gap: 24px;">
              ${activeAnalysis.charts.map(ch => {
                let rows = "";
                const maxVal = Math.max(...ch.data.map(p => p.value || 1));
                ch.data.forEach(d => {
                  const percent = Math.min(100, (d.value / maxVal) * 100);
                  rows += `
                    <tr style="border-bottom: 1px solid #f1f5f9; font-size: 11px;">
                      <td style="padding: 10px 12px; font-family: monospace; color: #334155; font-weight: 600;">${d.label}</td>
                      <td style="padding: 10px 12px; text-align: right; font-weight: 700; color: #0f172a;">${d.value.toLocaleString()}</td>
                      <td style="padding: 10px 12px; text-align: right; width: 220px;">
                        <div style="display: flex; align-items: center; gap: 8px; justify-content: flex-end;">
                          <span style="font-size: 10px; color: #64748b; font-family: monospace; margin: 0 4px;">${percent.toFixed(0)}%</span>
                          <div style="width: 130px; background-color: #f1f5f9; height: 8px; border-radius: 9999px; overflow: hidden; display: inline-block; position: relative; vertical-align: middle;">
                            <div style="background-color: #10b981; height: 100%; border-radius: 9999px; width: ${percent}%; position: absolute; top:0; ${isArabic ? "right:0;" : "left:0;"}"></div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  `;
                });

                return `
                  <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); margin-bottom: 16px;">
                    <h4 style="font-size: 13px; font-weight: 700; color: #1e293b; margin-top: 0; margin-bottom: 12px; display: flex; align-items: center; gap: 6px;">
                      <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: #10b981;"></span>
                      ${ch.title}
                    </h4>
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                      <thead>
                        <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0; font-size: 10px; text-transform: uppercase; color: #64748b;">
                          <th style="padding: 8px 12px; text-align: ${isArabic ? "right" : "left"};">${ch.xAxisLabel || (isArabic ? "الفئة" : "Label")}</th>
                          <th style="padding: 8px 12px; text-align: right;">${ch.yAxisLabel || (isArabic ? "القيمة" : "Value")}</th>
                          <th style="padding: 8px 12px; text-align: right; width: 220px;">${isArabic ? "النسبة البصرية" : "Visual Ratio"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${rows}
                      </tbody>
                    </table>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ""}

        <!-- Modern Corporate Footer -->
        <div class="border-t border-slate-100 mt-12 pt-6 flex justify-between items-center text-[10px] text-slate-400 pdf-mono" style="border-top: 1px solid #f1f5f9; margin-top: 48px; padding-top: 16px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: #94a3b8; font-family: monospace;">
          <p>© 2026 DataPulse AI Platform. Developed for cloud-native automated analytics synthesis.</p>
          <p style="font-weight: 700; color: #64748b; letter-spacing: 0.05em;">CONFIDENTIAL EXECUTIVE REPORT</p>
        </div>
      </div>
    `;

    document.body.appendChild(container);

    // To prevent html2canvas oklch() color spaces parsing crash, we temporarily override
    // document.styleSheets. This prevents scanning complex external CSS while avoiding
    // detaching DOM elements, which would trigger Vite's HMR to raise unhandled exceptions & WebSocket drops.
    const originalStyleSheetsDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, "styleSheets");
    Object.defineProperty(document, "styleSheets", {
      get: () => [],
      configurable: true
    });

    // We also temporarily hook getComputedStyle to convert any oklch color strings to standard hsl/hsla
    // which html2canvas has 100% full parser compatibility with.
    const replaceOklchWithHsl = (str: string): string => {
      if (typeof str !== "string" || !str.includes("oklch")) return str;
      return str.replace(/oklch\s*\(([^)]+)\)/g, (match, contents) => {
        try {
          const parts = contents.trim().split(/\s+/);
          if (parts.length < 3) return "rgb(128, 128, 128)";
          
          const lVal = parts[0];
          const cVal = parts[1];
          const hVal = parts[2];
          
          let l = parseFloat(lVal);
          if (lVal.includes("%")) l = l / 100;
          
          let c = parseFloat(cVal);
          if (cVal.includes("%")) c = c / 100;
          
          let h = parseFloat(hVal);
          
          let alpha: string | null = null;
          if (parts.length >= 5 && parts[3] === "/") {
            alpha = parts[4];
          } else if (parts.length >= 4) {
            if (parts[3].startsWith("/")) {
              alpha = parts[3].substring(1);
            } else {
              alpha = parts[3];
            }
          }
          
          const hDeg = isNaN(h) ? 0 : h;
          const sPercent = Math.min(100, Math.max(0, isNaN(c) ? 0 : (c / 0.4) * 100));
          const lPercent = Math.min(100, Math.max(0, isNaN(l) ? 0 : l * 100));
          
          if (alpha !== null) {
            return `hsla(${hDeg.toFixed(1)}, ${sPercent.toFixed(1)}%, ${lPercent.toFixed(1)}%, ${alpha})`;
          } else {
            return `hsl(${hDeg.toFixed(1)}, ${sPercent.toFixed(1)}%, ${lPercent.toFixed(1)}%)`;
          }
        } catch (e) {
          return "rgb(128, 128, 128)";
        }
      });
    };

    const originalGetComputedStyle = window.getComputedStyle;
    window.getComputedStyle = function (elt, pseudoElt) {
      const style = originalGetComputedStyle.call(this, elt, pseudoElt);
      return new Proxy(style, {
        get(target, prop) {
          if (prop === "getPropertyValue") {
            return function (propertyName: string) {
              const val = target.getPropertyValue(propertyName);
              return replaceOklchWithHsl(val);
            };
          }
          const val = Reflect.get(target, prop);
          if (typeof val === "function") {
            return (val as any).bind(target);
          }
          return typeof val === "string" ? replaceOklchWithHsl(val) : val;
        }
      }) as any;
    };

    const restoreStyleSheets = () => {
      if (originalStyleSheetsDescriptor) {
        Object.defineProperty(document, "styleSheets", originalStyleSheetsDescriptor);
      } else {
        delete (document as any).styleSheets;
      }
      window.getComputedStyle = originalGetComputedStyle;
    };

    // Failsafe timeout: if PDF generation / canvas drawing hangs (e.g., waiting for external resources), recover gracefully
    const failsafeTimeout = setTimeout(() => {
      console.warn("PDF generation timed out, executing clean fallback.");
      restoreStyleSheets();
      if (document.getElementById("pdf-loading-overlay")) {
        document.body.removeChild(overlay);
      }
      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
      // Standard print fallback
      try {
        if (window.self !== window.top) {
          alert(
            isArabic
              ? "استغرق تصدير الـ PDF وقتاً أطول من المتوقع، تم تحويلك تلقائياً إلى خيار الطباعة المباشرة لتتمكن من حفظ الملف كـ PDF فوراً وبسهولة عالية!"
              : "PDF compilation took longer than expected. Switched to print layout. Select 'Save as PDF' to save immediately!"
          );
        }
        window.print();
      } catch (e) {
        console.warn("Print fallback failed", e);
      }
    }, 4500);

    // Call html2canvas to render the offscreen node into a sharp image, then generate PDF
    html2canvas(container, {
      scale: 2, // Double resolution for ultra sharp font outlines
      useCORS: false, // Turn off CORS to avoid iframe silent hangs on external requests
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: 820
    }).then(canvas => {
      clearTimeout(failsafeTimeout);
      restoreStyleSheets();

      // Clear the loading screen overlay
      if (document.getElementById("pdf-loading-overlay")) {
        document.body.removeChild(overlay);
      }

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      
      // Initialize pristine A4 canvas
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      let position = 0;

      // Add pages sequentially matching exact canvas viewport coordinates
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      // Save as pristine PDF file
      pdf.save(`DataPulse_Executive_Report_${activeAnalysis.id.substring(9)}.pdf`);
      
      // Remove temporary DOM container
      document.body.removeChild(container);
    }).catch(error => {
      console.error("PDF compiling failed, executing fallback...", error);
      clearTimeout(failsafeTimeout);
      restoreStyleSheets();

      // Remove loading overlay
      if (document.getElementById("pdf-loading-overlay")) {
        document.body.removeChild(overlay);
      }

      if (document.body.contains(container)) {
        document.body.removeChild(container);
      }
    });
  };

  const downloadExcelFallback = () => {
    if (!activeAnalysis) return;
    // Build CSV representation of recommendations & summaries
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "SECTION,CONTENT\n";
    csvContent += `"Analysis Date","${activeAnalysis.createdAt}"\n`;
    csvContent += `"Executive Summary","${activeAnalysis.summary.replace(/"/g, '""')}"\n\n`;
    csvContent += "INSIGHTS\n";
    activeAnalysis.insights.forEach((ins) => {
      csvContent += `"Key Insight","${ins.replace(/"/g, '""')}"\n`;
    });
    csvContent += "\nRECOMMENDATIONS\n";
    activeAnalysis.recommendations.forEach((rec) => {
      csvContent += `"Strategic Advice","${rec.replace(/"/g, '""')}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `datapulse_report_${activeAnalysis.id.substring(9)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`min-h-screen font-sans flex flex-col transition-colors duration-200 ${mode === "dark" ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"}`}>
      
      {/* HEADER BAR */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/70 dark:bg-slate-950/70 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
          
          {/* Logo and system trigger */}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setCurrentScreen("landing")}>
            <DataPulseLogo className="h-7" />
            <span className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 px-1.5 py-0.5 rounded uppercase font-mono tracking-wider">
              SaaS
            </span>
          </div>

          {/* Nav Items */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            {userToken ? (
              <>
                <button
                  onClick={() => setCurrentScreen("dashboard")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    currentScreen === "dashboard" ? "bg-emerald-500 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                  }`}
                  id="nav_dashboard"
                >
                  {translate("dash")}
                </button>
                {activeAnalysisId && (
                  <button
                    onClick={() => setCurrentScreen("analysis")}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      currentScreen === "analysis" ? "bg-emerald-500 text-white" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                    }`}
                    id="nav_active_analysis"
                  >
                    {translate("insightsTab")}
                  </button>
                )}
                <button
                  onClick={() => setCurrentScreen("settings")}
                  className={`p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors ${
                    currentScreen === "settings" ? "bg-slate-100 dark:bg-slate-900 text-emerald-500" : ""
                  }`}
                  title="Settings"
                  id="nav_settings"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setAuthMode("login"); setCurrentScreen("auth"); }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                >
                  {translate("login")}
                </button>
                <button
                  onClick={() => { setAuthMode("register"); setCurrentScreen("auth"); }}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-950 rounded-lg hover:opacity-90 transition-all shadow-sm"
                >
                  {translate("register")}
                </button>
              </>
            )}

            <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block" />

            {/* Bilingual and Mode Toggles */}
            <button
              onClick={toggleLang}
              className="px-2 py-1 text-[11px] font-mono font-bold tracking-tight rounded bg-slate-100 dark:bg-slate-900 hover:bg-emerald-500/10 hover:text-emerald-500 transition-colors duration-150"
              title="Toggle Language"
              id="lang_switch_btn"
            >
              <Languages className="w-3.5 h-3.5 inline mr-1" />
              {lang === "en" ? "Ar" : "En"}
            </button>

            <button
              onClick={toggleMode}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-950 transition-colors duration-150"
              title="Toggle Theme"
              id="theme_switch_btn"
            >
              {mode === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

        </div>
      </header>

      {/* BODY MAIN */}
      <main className="flex-grow relative">

        {/* PAGE 1: LANDING PAGE */}
        {currentScreen === "landing" && (
          <div className="overflow-hidden pb-16">
            
            {/* Ambient glows */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute top-10 right-20 w-[200px] h-[200px] bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />

            {/* Hero container */}
            <div className="max-w-4xl mx-auto px-4 pt-16 sm:pt-24 text-center relative z-10">
              
              <div className="flex justify-center mb-10">
                <div className="p-4 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-3xl shadow-xl shadow-emerald-500/5 transition-all hover:scale-105 duration-300">
                  <DataPulseLogo className="h-12" />
                </div>
              </div>
              
              <div className="inline-flex items-center gap-2 bg-emerald-500/10 dark:bg-emerald-400/5 text-emerald-500 dark:text-emerald-400 text-xs px-3 py-1.5 rounded-full font-mono font-semibold tracking-wide mb-6 border border-emerald-500/20 shadow-sm animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{translate("tagline")}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-6 leading-[1.15]">
                {translate("heroTitle")}
              </h1>

              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed font-sans">
                {translate("heroSubtitle")}
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                {userToken ? (
                  <button
                    onClick={() => setCurrentScreen("dashboard")}
                    className="w-full sm:w-auto px-6 py-3 font-semibold text-sm bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-all shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2 group cursor-pointer"
                  >
                    <span>{translate("dash")}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => { setAuthMode("register"); setCurrentScreen("auth"); }}
                      className="w-full sm:w-auto px-6 py-3 font-semibold text-sm bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-all shadow-md shadow-emerald-500/10 flex items-center justify-center gap-2 group cursor-pointer"
                    >
                      <span>{translate("register")}</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </button>
                    <button
                      onClick={handleDemoMode}
                      className="w-full sm:w-auto px-6 py-3 font-semibold text-sm bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800/80 transition-all cursor-pointer"
                    >
                      Try Instant Live Demo
                    </button>
                  </>
                )}
              </div>

              <div className="mt-4 text-xs text-slate-400">
                {translate("trialNoCard")}
              </div>

              {/* Landing stats section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto mt-16 p-4 rounded-2xl bg-white/40 dark:bg-slate-900/40 border border-slate-200/50 dark:border-slate-900/50 backdrop-blur-sm shadow-sm font-mono text-center text-xs text-slate-500">
                <div className="p-2 border-b sm:border-b-0 sm:border-r border-slate-200/50 dark:border-slate-800/50">
                  <span className="block text-lg font-bold text-slate-900 dark:text-white font-display mb-1">12,480+</span>
                  {translate("clientsMetric")}
                </div>
                <div className="p-2 border-b sm:border-b-0 sm:border-r border-slate-200/50 dark:border-slate-800/50">
                  <span className="block text-lg font-bold text-slate-900 dark:text-white font-display mb-1">&lt; 2.5s</span>
                  {translate("speedMetric")}
                </div>
                <div className="p-2">
                  <span className="block text-lg font-bold text-slate-900 dark:text-white font-display mb-1">99.4%</span>
                  {translate("accuracyMetric")}
                </div>
              </div>

              {/* Multi format icons info */}
              <div className="mt-16 text-center max-w-xl mx-auto">
                <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-6">SUPPORTED MULTI-FORMAT INTELLIGENCE</p>
                <div className="flex justify-center items-center gap-6 text-slate-400">
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="w-8 h-8 text-rose-500" />
                    <span className="text-[11px] font-mono font-medium">PDf Reader</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <FileSpreadsheet className="w-8 h-8 text-emerald-500" />
                    <span className="text-[11px] font-mono font-medium">Excel Works</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <Terminal className="w-8 h-8 text-indigo-500" />
                    <span className="text-[11px] font-mono font-medium">CSV Datasets</span>
                  </div>
                </div>
              </div>

            </div>

            {/* SECTIONS: FEATURES, TESTIMONIALS & PRICING */}
            <section className="max-w-7xl mx-auto px-4 mt-24">
              <div className="text-center mb-12">
                <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">{translate("features")}</h2>
                <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto mt-2">Built for finance analysts, content editors, developers, and data science enthusiasts.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/50 shadow-sm">
                  <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center mb-4">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-semibold text-base mb-2">Cross-Document Correlation</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">Combine multiple different sheets, logs, and summaries together. Analyze trends and cross-references concurrently in one interactive chat window.</p>
                </div>
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/50 shadow-sm">
                  <div className="w-10 h-10 bg-indigo-500/10 text-indigo-500 rounded-xl flex items-center justify-center mb-4">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-semibold text-base mb-2">Auto-Generated Charts</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">Let Gemini understand numbers dynamically. Converts raw data columns instantly into customizable SVG coordinate plots for visual summaries.</p>
                </div>
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/50 shadow-sm">
                  <div className="w-10 h-10 bg-rose-500/10 text-rose-500 rounded-xl flex items-center justify-center mb-4">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-semibold text-base mb-2">Bilingual Conversation</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">Fully fluent in Arabic and English text models. Generates Arabic summaries and supports interactive right-to-left layout constraints seamlessly.</p>
                </div>
              </div>
            </section>

            {/* Testimonials */}
            <section className="bg-slate-100/55 dark:bg-slate-950/40 py-16 mt-24 border-y border-slate-200/40 dark:border-slate-800/40">
              <div className="max-w-7xl mx-auto px-4">
                <div className="text-center mb-10">
                  <h2 className="font-display font-bold text-2xl tracking-tight">{translate("testimonials")}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                  <div className="p-6 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/55 shadow-sm">
                    <p className="text-xs text-slate-500 italic leading-relaxed mb-4">"We saved scores of analyst hours by loading client sales ledgers right into DataPulse. The automatic CSV rendering combined with Gemini charts gives us boardroom-ready data reports immediately."</p>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold text-xs">MA</div>
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Mazen Al-Otaibi</span>
                        <span className="block text-[10px] text-slate-400">Chief Business Analytics Officer</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/55 shadow-sm">
                    <p className="text-xs text-slate-500 italic leading-relaxed mb-4">"Processing multi-sheet Excel spreadsheets in Arabic was extremely difficult. This toll parses and summarizes the records perfectly, letting us download clean CSV sheets right back out."</p>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">CH</div>
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Charlotte Howard</span>
                        <span className="block text-[10px] text-slate-400">Head of Data Science</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Pricing Options */}
            <section className="max-w-4xl mx-auto px-4 mt-24 text-center">
              <div className="mb-10">
                <h2 className="font-display font-bold text-3xl tracking-tight">{translate("pricing")}</h2>
                <p className="text-xs text-slate-500 mt-2">Simple cost layout, pay-as-you-go parameters, turnkey support.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-start max-w-3xl mx-auto text-left">
                {/* Free Plan */}
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                  <h3 className="font-display font-bold text-lg mb-1">{translate("freePlanStatus")}</h3>
                  <p className="text-slate-555 text-xs mb-4">Perfect for trial testing & short document Q&A.</p>
                  <div className="mb-6">
                    <span className="font-display text-3xl font-extrabold">$0</span>
                    <span className="text-xs text-slate-400"> / month</span>
                  </div>
                  <ul className="text-xs space-y-3 mb-8 text-slate-600 dark:text-slate-400">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> 5 file analyses total</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> PDF, Excel, CSV support</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-500" /> Auto-Generated SVG charts</li>
                    <li className="opacity-50 flex items-center gap-2"><Check className="w-4 h-4 text-slate-300" /> Multi-file concurrent analyses</li>
                  </ul>
                  <button
                    onClick={handleDemoMode}
                    className="w-full py-2.5 rounded-xl font-semibold text-xs border border-slate-300 dark:border-slate-800 text-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {translate("freeSlogan")}
                  </button>
                </div>

                {/* Pro Plan */}
                <div className="p-6 rounded-2xl bg-slate-900 dark:bg-slate-950 text-white border-2 border-emerald-500 shadow-xl relative overflow-hidden">
                  <div className="absolute top-3 right-3 bg-emerald-500 text-slate-950 text-[9px] font-bold font-mono px-2 py-0.5 rounded-full uppercase tracking-wider">
                    POPULAR
                  </div>
                  <h3 className="font-display font-bold text-lg mb-1">{translate("proPlanStatus")}</h3>
                  <p className="text-slate-400 text-xs mb-4">Unlimited capacity for active business scaling.</p>
                  <div className="mb-6">
                    <span className="font-display text-3xl font-extrabold">$19</span>
                    <span className="text-xs text-slate-400"> / month</span>
                  </div>
                  <ul className="text-xs space-y-3 mb-8 text-slate-400">
                    <li className="flex items-center gap-2 text-white"><Check className="w-4 h-4 text-emerald-400" /> Unlimited file analyses</li>
                    <li className="flex items-center gap-2 text-white"><Check className="w-4 h-4 text-emerald-400" /> Complete multi-file correlation</li>
                    <li className="flex items-center gap-2 text-white"><Check className="w-4 h-4 text-emerald-400" /> Turnkey PDF/Excel reports download</li>
                    <li className="flex items-center gap-2 text-white"><Check className="w-4 h-4 text-emerald-400" /> Dedicated Gemini-3.5-flash tuning</li>
                  </ul>
                  <button
                    onClick={userToken ? handleUpgradeToPro : () => { setAuthMode("register"); setCurrentScreen("auth"); }}
                    className="w-full py-2.5 rounded-xl font-semibold text-xs bg-emerald-500 text-white text-center hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/10 cursor-pointer"
                  >
                    Upgrade to Premium
                  </button>
                </div>
              </div>
            </section>

          </div>
        )}

        {/* PAGE 2: AUTH PAGE */}
        {currentScreen === "auth" && (
          <div className="max-w-md mx-auto px-4 py-24 relative z-10 font-sans">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-8 shadow-md">
              
              {/* verification state screen layout */}
              {authMode === "verification" ? (
                <div className="text-center">
                  <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/20">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  <h2 className="font-display font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white mb-2">
                    Verify Your Email
                  </h2>
                  <p className="text-sm text-slate-550 dark:text-slate-400 mb-6 leading-relaxed">
                    We have successfully dispatched a verification link to your email box. Please check your inbox and confirm your address to unlock access to DataPulse AI.
                  </p>
                  <button
                    onClick={() => { setAuthMode("login"); setAuthError(""); setAuthSuccessMessage(""); }}
                    className="w-full py-2.5 bg-emerald-500 text-white font-semibold text-xs rounded-lg hover:bg-emerald-600 transition-colors shadow-sm cursor-pointer"
                  >
                    Return to Login Screen
                  </button>
                </div>
              ) : (
                <>
                  <div className="text-center mb-6">
                    <div className="flex justify-center mb-4">
                      <DataPulseLogo iconOnly className="h-9" />
                    </div>
                    <h2 className="font-display font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white">
                      {authMode === "login" && "Sign In to DataPulse"}
                      {authMode === "register" && "Create Your Account"}
                      {authMode === "forgot" && "Reset Password"}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {authMode === "login" && "Ready to manage high-precision document telemetry."}
                      {authMode === "register" && "Unlock high-precision document automated telemetry."}
                      {authMode === "forgot" && "Re-establish secure workspace credentials."}
                    </p>
                  </div>

                  {authError && (
                    <div className="mb-4 p-3 rounded-lg text-xs bg-rose-500/10 border border-rose-500/20 text-rose-500 font-medium">
                      {authError}
                    </div>
                  )}

                  {authSuccessMessage && (
                    <div className="mb-4 p-3 rounded-lg text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-medium font-sans">
                      {authSuccessMessage}
                    </div>
                  )}

                  <form onSubmit={handleAuthSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Email address
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        required
                      />
                    </div>

                    {authMode !== "forgot" && (
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                            Password
                          </label>
                          {authMode === "login" && (
                            <button
                              type="button"
                              onClick={() => { setAuthMode("forgot"); setAuthError(""); setAuthSuccessMessage(""); }}
                              className="text-[10px] text-emerald-500 hover:underline font-semibold"
                            >
                              Forgot Password?
                            </button>
                          )}
                        </div>
                        <input
                          type="password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          required
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-500 text-white font-semibold text-xs rounded-lg hover:bg-emerald-600 transition-colors shadow-sm cursor-pointer"
                    >
                      {authMode === "login" && "Access Workspace"}
                      {authMode === "register" && "Register Credentials"}
                      {authMode === "forgot" && "Send Reset Link"}
                    </button>
                  </form>

                  {authMode !== "forgot" && (
                    <>
                      <div className="relative my-6 text-center">
                        <span className="relative z-10 px-2 text-[10px] bg-white dark:bg-slate-900 text-slate-400 uppercase font-bold tracking-widest">
                          OR ACCESS TELEMETRY INSTANTLY
                        </span>
                        <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-slate-200 dark:bg-slate-800 -z-0" />
                      </div>

                      <button
                        onClick={handleDemoMode}
                        className="w-full py-2 bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-lg hover:opacity-90 transition-all cursor-pointer"
                      >
                        Access sandbox with Demo User
                      </button>
                    </>
                  )}

                  <div className="mt-6 text-center text-xs text-slate-500">
                    {authMode === "login" && (
                      <>
                        Don't have an account?{" "}
                        <button onClick={() => { setAuthMode("register"); setAuthError(""); setAuthSuccessMessage(""); }} className="text-emerald-500 hover:underline font-semibold">
                          Sign Up Free
                        </button>
                      </>
                    )}
                    {authMode === "register" && (
                      <>
                        Already have an account?{" "}
                        <button onClick={() => { setAuthMode("login"); setAuthError(""); setAuthSuccessMessage(""); }} className="text-emerald-500 hover:underline font-semibold">
                          Login Here
                        </button>
                      </>
                    )}
                    {authMode === "forgot" && (
                      <button onClick={() => { setAuthMode("login"); setAuthError(""); setAuthSuccessMessage(""); }} className="text-emerald-500 hover:underline font-semibold">
                        Back to Login Screen
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* PAGE 3: DASHBOARD WORKSPACE */}
        {currentScreen === "dashboard" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 font-sans">
            
            {/* Top Workspace status header cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              
              {/* Profile Card */}
              <div className="bg-white dark:bg-slate-900/45 border border-slate-200 dark:border-slate-800/70 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">ACTIVE SESSION</span>
                  {userProfile?.plan === UserPlan.PRO ? (
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      <Crown className="w-3 h-3" /> PRO ULTRA
                    </span>
                  ) : (
                    <span className="text-[9px] font-mono font-bold bg-slate-150 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-full">
                      FREE TIER
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-base text-slate-800 dark:text-slate-100 truncate">
                  {userProfile?.email || "Anonymous Workspace"}
                </h3>
                <p className="text-[10px] font-mono text-slate-500 mt-1">Client Sandbox Session ID: {userProfile?.id}</p>
              </div>

              {/* Usage Stats Paywall Card */}
              <div className="bg-white dark:bg-slate-900/45 border border-slate-200 dark:border-slate-800/70 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">{translate("usageLimit")}</span>
                  <HelpCircle className="w-4 h-4 text-slate-400" title="Usage resets every calendar month" />
                </div>
                
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-2xl font-extrabold text-slate-800 dark:text-white">
                    {userProfile?.usageCount || 0}
                  </span>
                  <span className="text-xs text-slate-400">
                    / {userProfile?.plan === UserPlan.PRO ? "Unlimited" : "5 analyses"}
                  </span>
                </div>

                {/* Progress bar and simulated reset */}
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden mt-3 mb-1">
                  <div
                    className={`h-full transition-all duration-300 ${userProfile?.usageCount && userProfile.usageCount >= 5 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                    style={{ width: `${userProfile?.plan === UserPlan.PRO ? 20 : Math.min(100, ((userProfile?.usageCount || 0) / 5) * 100)}%` }}
                  />
                </div>

                <div className="flex justify-between items-center text-[10px] font-mono text-slate-500">
                  <span>Usage telemetry metrics</span>
                  <button onClick={handleResetLimits} className="hover:text-emerald-500 hover:underline flex items-center gap-1">
                    <RefreshCw className="w-2.5 h-2.5" /> reset values
                  </button>
                </div>
              </div>

              {/* API and System configuration Status */}
              <div className="bg-white dark:bg-slate-900/45 border border-slate-200 dark:border-slate-800/70 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">{translate("apiStatus")}</span>
                  <span className={`w-2.5 h-2.5 rounded-full ${apiConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"}`} />
                </div>
                
                <h3 className="font-display font-semibold text-xs text-slate-800 dark:text-slate-100">
                  {apiConnected ? translate("apiActive") : translate("apiMissing")}
                </h3>
                <p className="text-[10.5px] text-slate-400/80 leading-relaxed mt-2 font-mono">
                  Framework model: <span className="text-emerald-500 font-bold font-sans">gemini-3.5-flash</span> (high speed)
                </p>
              </div>

            </div>

            {/* DUAL WORKSPACE DIVISION (Upload Dropzone + Files Directory Lists) */}
            <div className={`grid grid-cols-1 lg:grid-cols-5 gap-8`}>
              
              {/* Left Column (Upload widgets & Controls) - Column span 2 */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* File Dropzone card */}
                <div
                  onDragOver={handleDragOver}
                  onDrop={handleDropFiles}
                  className="bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors group relative cursor-pointer"
                >
                  <input
                    type="file"
                    multiple
                    onChange={handleFileSelectInput}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    id="dropzone_file_input"
                  />
                  
                  <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-105 transition-transform duration-200">
                    <Upload className="w-5 h-5" />
                  </div>

                  <h3 className="font-display font-bold text-[14.5px] mb-1">
                    {translate("uploadTitle")}
                  </h3>
                  <p className="text-xs text-slate-400 mb-4 max-w-xs mx-auto">
                    {translate("uploadSubtitle")}
                  </p>
                  
                  <span className="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-lg text-[10.5px] font-semibold">
                    Select files from local storage
                  </span>

                  <p className="text-[10px] text-slate-500/85 max-w-xs mx-auto mt-4 font-mono">
                    {translate("multiFileHelp")}
                  </p>
                </div>

                {/* Upload progresses indicators if active */}
                {uploadProgress !== null && (
                  <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs">
                    <div className="flex justify-between items-center mb-1.5 font-semibold">
                      <span className="animate-pulse">{uploadStatus}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                )}

                {/* Manual data pasting utility */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-sm">
                  <button
                    onClick={() => setShowManualPaste(!showManualPaste)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left focus:outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-emerald-500" />
                      <span className="font-display font-semibold text-xs tracking-tight">Paste Raw Logs & Comma-Separated Data</span>
                    </div>
                    <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${showManualPaste ? "rotate-90" : ""}`} />
                  </button>

                  {showManualPaste && (
                    <form onSubmit={handleManualPasteSubmit} className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">
                          Dataset Name (e.g. sales_2026)
                        </label>
                        <input
                          type="text"
                          value={manualTextTitle}
                          onChange={(e) => setManualTextTitle(e.target.value)}
                          placeholder="sales_records_june"
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">
                          Comma-Separated Values (CSV Format)
                        </label>
                        <textarea
                          rows={6}
                          value={manualTextBody}
                          onChange={(e) => setManualTextBody(e.target.value)}
                          placeholder="Month,Revenue,Expenses&#10;January,12000,9500&#10;February,14000,10200&#10;March,16500,11000&#10;April,18000,11800"
                          className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold rounded-lg hover:opacity-95 transition-all cursor-pointer"
                      >
                        Register Custom Dataset
                      </button>
                    </form>
                  )}
                </div>

                {/* Subscriptions upgrade paywall warnings if relevant */}
                {userProfile?.plan === UserPlan.FREE && (
                  <div className="p-5 rounded-2xl border-2 border-emerald-500 bg-emerald-500/5 shadow-md flex items-start gap-4">
                    <Zap className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-display font-bold text-xs">Become a member of Pro Cloud</h4>
                      <p className="text-[11px] text-slate-400 leading-normal mt-1 mb-3">
                        {translate("upgradeDesc")}
                      </p>
                      <button
                        onClick={handleUpgradeToPro}
                        className="px-4 py-1.5 bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg hover:bg-emerald-400 transition-colors shadow-md shadow-emerald-500/10 cursor-pointer"
                      >
                        {translate("upgradeBtn")}
                      </button>
                    </div>
                  </div>
                )}

              </div>

              {/* Right Column (Files Directory Table & Action launchpads) - Column span 3 */}
              <div className="lg:col-span-3 space-y-6">

                {/* Database files manager list */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                  
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <h3 className="font-display font-semibold text-xs tracking-tight">{translate("recentFiles")}</h3>
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded">
                      {fileList.length} files total
                    </span>
                  </div>

                  {fileList.length === 0 ? (
                    <div className="p-12 text-center text-slate-500 flex flex-col items-center justify-center">
                      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-950 text-slate-400 rounded-full flex items-center justify-center mb-3">
                        <FileText className="w-5 h-5" />
                      </div>
                      <p className="text-xs leading-normal max-w-sm">{translate("noFilesYet")}</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-500 select-none">
                        <thead className="bg-slate-100/40 dark:bg-slate-950/20 text-[10px] uppercase font-bold tracking-widest border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-2.5 px-4 w-10">Select</th>
                            <th className="py-2.5 px-3">File Name</th>
                            <th className="py-2.5 px-3">Formats</th>
                            <th className="py-2.5 px-3">Weight</th>
                            <th className="py-2.5 px-4 text-right">Delete</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                          {fileList.map((file) => {
                            const isSelected = selectedFileIds.includes(file.id);
                            return (
                              <tr
                                key={file.id}
                                className={`transition-colors hover:bg-slate-100/30 dark:hover:bg-slate-950/20 ${
                                  isSelected ? "bg-emerald-500/5 dark:bg-emerald-400/5" : ""
                                }`}
                              >
                                <td className="py-3 px-4 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleFileSelection(file.id)}
                                    className="w-3.5 h-3.5 text-emerald-500 focus:ring-0 rounded border-slate-300 dark:border-slate-850 bg-transparent"
                                  />
                                </td>
                                <td className="py-3 px-3 font-medium text-slate-900 dark:text-white max-w-[140px] truncate">
                                  {file.name}
                                </td>
                                <td className="py-3 px-3">
                                  <span className="px-1.5 py-0.5 bg-slate-120 dark:bg-slate-800 text-slate-400 font-mono text-[9px] rounded">
                                    {file.name.substring(file.name.lastIndexOf(".") + 1).toUpperCase()}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-mono text-[10.5px]">
                                  {file.size > 1024 * 1024
                                    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                                    : `${Math.round(file.size / 1024)} KB`}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => handleDeleteFile(file.id)}
                                    className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                </div>

                {/* Multiselect Command Action Bar */}
                {selectedFileIds.length > 0 && (
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-md pr-5">
                    <div className="flex items-center gap-3 font-sans">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <div>
                        <span className="block text-xs font-bold text-slate-900 dark:text-white">
                          Concurrently analyze {selectedFileIds.length} files
                        </span>
                        <span className="block text-[10.5px] text-slate-400">
                          Cross-correlate multiple spreadsheets & summaries concurrently
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={handleLaunchAnalysis}
                      disabled={isAnalysing}
                      className="w-full sm:w-auto px-5 py-2.5 font-bold text-xs bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-400 text-slate-950 shadow-md shadow-emerald-500/10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isAnalysing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>{translate("analyzingText")}</span>
                        </>
                      ) : (
                        <>
                          <Layers className="w-3.5 h-3.5" />
                          <span>{translate("analyzeBtn")}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Limit Exceeded Wall Dialog if active */}
                {analysisError === "PAYWALL" && (
                  <div className="p-5 bg-rose-500/10 border-2 border-rose-500 rounded-2xl text-rose-500 space-y-3">
                    <div className="flex gap-2">
                      <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-display font-extrabold text-xs">Analysis Blocked: Free Plan Limit Reached!</h4>
                        <p className="text-[11px] leading-normal mt-1">{translate("limitWarning")}</p>
                      </div>
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={handleUpgradeToPro}
                        className="px-4 py-1.5 bg-rose-500 text-white font-bold text-xs rounded-lg hover:opacity-95 transition-all shadow-sm"
                      >
                        {translate("upgradeBtn")}
                      </button>
                      <button
                        onClick={handleResetLimits}
                        className="px-3.5 py-1.5 bg-transparent border border-rose-500 font-semibold text-xs rounded-lg text-rose-500 hover:bg-rose-500/10 transition-all font-mono"
                      >
                        Reset limits for testing
                      </button>
                    </div>
                  </div>
                )}

                {/* General Analysis Error notice */}
                {analysisError && analysisError !== "PAYWALL" && (
                  <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs rounded-2xl font-medium">
                    {analysisError}
                  </div>
                )}

                {/* Historical Analyses Lists Card */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                  
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-slate-400" />
                    <h3 className="font-display font-semibold text-xs tracking-tight">{translate("historyTitle")}</h3>
                  </div>

                  {analyses.length === 0 ? (
                    <div className="p-10 text-center text-slate-500 flex flex-col items-center justify-center font-sans">
                      <p className="text-xs">{translate("noDataSelected")}</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {analyses.map((an) => (
                        <div
                          key={an.id}
                          onClick={() => {
                            setActiveAnalysisId(an.id);
                            setCurrentScreen("analysis");
                          }}
                          className="p-4 flex items-center justify-between hover:bg-slate-100/40 dark:hover:bg-slate-950/20 cursor-pointer transition-colors"
                        >
                          <div className="space-y-1">
                            <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate max-w-sm">
                              Summary for file IDs: {an.fileIds.join(", ")}
                            </span>
                            <span className="block text-[10px] text-slate-500 font-mono">
                              Processed calculations at: {new Date(an.createdAt).toLocaleString()}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2 text-emerald-500 text-[11px] font-semibold">
                            <span>Open Insight Window</span>
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                </div>

              </div>

            </div>

          </div>
        )}

        {/* PAGE 5: ACTIVE ANALYSIS RESULTS (Insights, Recommendations, Charts, and Chat) */}
        {currentScreen === "analysis" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 font-sans">
            
            {/* Back button link */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <button
                onClick={() => setCurrentScreen("dashboard")}
                className="text-xs font-semibold hover:text-emerald-500 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {translate("backToDash")}
              </button>

              <div className="flex gap-2.5">
                <button
                  onClick={triggerPrintReport}
                  className="px-4 py-2 bg-emerald-500 text-slate-950 font-bold text-xs rounded-xl hover:bg-emerald-400 transition-colors shadow-md shadow-emerald-500/10 flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{translate("downloadReport")}</span>
                </button>
                <button
                  onClick={downloadExcelFallback}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-xs rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800/80 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                  <span>{translate("downloadExcel")}</span>
                </button>
              </div>
            </div>

            {/* If no analysis is loaded */}
            {!activeAnalysis ? (
              <div className="p-16 border rounded-2xl text-center text-slate-500">
                <AlertTriangle className="w-8 h-8 mx-auto mb-3" />
                <p>{translate("noDataSelected")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                
                {/* PDF printable report block - Left Grid (Insighs + Figures) column span 3 */}
                <div className="lg:col-span-3 space-y-6 lg:max-h-[80vh] lg:overflow-y-auto pr-2">
                  
                  {/* Executive summary block */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/50 rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <Sparkles className="w-4 h-4 text-emerald-500" />
                      <h3 className="font-display font-bold text-sm tracking-tight">Executive AI Summary Findings</h3>
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-350 pr-2">
                      {activeAnalysis.summary}
                    </p>
                  </div>

                  {/* Highlights section */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Key insights table list */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/50 rounded-2xl p-5 shadow-sm">
                      <h4 className="font-display font-semibold text-xs mb-3 text-slate-800 dark:text-slate-100">Key Discoveries & Anomalies</h4>
                      <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                        {activeAnalysis.insights.map((ins, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0 mt-1.5" />
                            <span className="leading-relaxed">{ins}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Recommendations table list */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/50 rounded-2xl p-5 shadow-sm">
                      <h4 className="font-display font-semibold text-xs mb-3 text-slate-800 dark:text-slate-100">Actionable Suggestions</h4>
                      <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                        {activeAnalysis.recommendations.map((rec, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0 mt-1.5" />
                            <span className="leading-relaxed">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                  </div>

                  {/* Interactive telemetries charts block */}
                  {activeAnalysis.charts && activeAnalysis.charts.length > 0 && (
                    <div className="space-y-6">
                      <h3 className="font-display font-bold text-sm tracking-tight mb-2 flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-500" />
                        <span>Visual Dataset Telemetry</span>
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {activeAnalysis.charts.map((ch, idx) => (
                          <AnalyticsCharts key={idx} chart={ch} />
                        ))}
                      </div>
                    </div>
                  )}

                </div>

                {/* Right Grid (Dynamic Companion Chat Dialogue window) column span 2 */}
                <div className="lg:col-span-2 flex flex-col h-[70vh] sm:h-[80vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm relative">
                  
                  {/* Chat dialog top header */}
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/20 flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-xs tracking-tight">{translate("chatTab")}</h3>
                      <span className="text-[10px] text-slate-400 font-mono">Connected context from uploaded files</span>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  </div>

                  {/* Messages list body panel */}
                  <div className="flex-grow p-4 overflow-y-auto space-y-4">
                    {chatMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                        <MessageSquare className="w-8 h-8 text-emerald-550/40 mb-3" />
                        <h4 className="font-display font-bold text-xs mb-1">{translate("askedDocTitle")}</h4>
                        <p className="text-[11px] leading-relaxed max-w-xs">{lang === "ar" ? "اطرح أي سؤال حول بياناتك المستخرجة وسيقوم Gemini بالجواب الفوري." : "Ask any analytical equation, extract columns, synthesize tables or discover anomalies immediately."}</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {chatMessages.map((msg, idx) => {
                          const isUser = msg.role === "user";
                          return (
                            <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                              <div
                                className={`rounded-2xl px-4 py-2.5 text-xs max-w-[85%] leading-relaxed ${
                                  isUser
                                    ? "bg-slate-900 border-indigo-650 text-white "
                                    : "bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100"
                                }`}
                              >
                                {msg.text}
                              </div>
                            </div>
                          );
                        })}
                        {chatLoading && (
                          <div className="flex justify-start">
                            <div className="bg-slate-100 dark:bg-slate-950 rounded-2xl px-4 py-3 text-xs text-slate-400 font-mono flex items-center gap-2">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>{translate("modelTyping")}</span>
                            </div>
                          </div>
                        )}
                        <div ref={chatBottomRef} />
                      </div>
                    )}
                  </div>

                  {/* Message formulation bar */}
                  <form onSubmit={handleSendChatMessage} className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={translate("askedDocTitle")}
                      className="flex-grow px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-805 bg-transparent focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || chatLoading}
                      className="px-4 py-2 bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 rounded-xl text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-40 select-none flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{translate("sendMsg")}</span>
                    </button>
                  </form>

                </div>

              </div>
            )}

          </div>
        )}

        {/* PAGE 7: SETTINGS HUB */}
        {currentScreen === "settings" && (
          <div className="max-w-3xl mx-auto px-4 py-8 relative z-10 font-sans">
            <h2 className="font-display font-extrabold text-2xl tracking-tight mb-6">Application Workspace Settings</h2>

            <div className="space-y-6">

              {/* Developer credentials warning or setups */}
              <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
                <div className="flex gap-4">
                  <Terminal className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-display font-semibold text-sm mb-1">{translate("apiStatus")}</h3>
                    <p className="text-xs text-slate-555 leading-relaxed mb-4">
                      {translate("howToConnect")}
                    </p>

                    <div className="p-3.5 bg-slate-100 dark:bg-slate-950 rounded-xl font-mono text-[11px] text-slate-400 space-y-1">
                      <p className="font-semibold text-emerald-500">// .env configuration template</p>
                      <p>GEMINI_API_KEY="your_secure_api_key_here"</p>
                      <p>APP_URL="https://ais-dev-aq7vmfulk_.."</p>
                    </div>

                    <div className="flex items-center gap-2 mt-4 text-xs font-mono">
                      <span>Live connector profile:</span>
                      {apiConnected ? (
                        <span className="text-emerald-500 font-bold">● Connected</span>
                      ) : (
                        <span className="text-amber-500">● Sandbox Simulated Mode</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile configurations settings */}
              <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
                <div className="flex gap-4">
                  <Settings className="w-5 h-5 text-indigo-500 flex-shrink-0 mt-1" />
                  <div className="w-full">
                    <h3 className="font-display font-semibold text-sm mb-4">{translate("profile")}</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mb-1">EMAIL ADDRESS</span>
                        <span className="block p-2 bg-slate-100 dark:bg-slate-950 rounded-lg text-slate-700 dark:text-slate-300 font-mono">
                          {userProfile?.email || "demo@example.com"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mb-1">SUBSCRIPTION SYSTEM STATE</span>
                        <div className="flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-950 rounded-lg">
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {userProfile?.plan || "FREE"}
                          </span>
                          {userProfile?.plan === UserPlan.FREE && (
                            <button onClick={handleUpgradeToPro} className="text-emerald-500 hover:text-emerald-400 font-bold text-[10.5px]">
                              {translate("upgradeBtn")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Languages select block */}
              <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
                <div className="flex gap-4">
                  <Languages className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-display font-semibold text-sm mb-2">{translate("languageSelect")}</h3>
                    <p className="text-xs text-slate-555 mb-4">Select the primary default layouts and translation directions.</p>
                    
                    <div className="flex gap-3">
                      <button
                        onClick={() => { if (lang !== "en") toggleLang(); }}
                        className={`px-4 py-2 rounded-lg font-bold text-xs select-none transition-all ${
                          lang === "en" ? "bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-900 shadow" : "bg-slate-100 dark:bg-slate-950 text-slate-400"
                        }`}
                      >
                        English translation LTR
                      </button>
                      <button
                        onClick={() => { if (lang !== "ar") toggleLang(); }}
                        className={`px-4 py-2 rounded-lg font-bold text-xs select-none transition-all ${
                          lang === "ar" ? "bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-900 shadow" : "bg-slate-100 dark:bg-slate-950 text-slate-400"
                        }`}
                      >
                        العربية النسخ المتماثل RTL
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* FOOTER BAR */}
      <footer className="mt-12 border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 py-5 select-none z-10 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11.5px] text-slate-400">
            © 2026 {translate("brand")} Inc. Developed for cloud-native deployment. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>SSL Secure Encryption</span>
            </span>
          </div>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SaaSAppContent />
    </ThemeProvider>
  );
}
