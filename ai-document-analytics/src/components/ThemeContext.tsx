/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";
import { UserProfile, UserPlan } from "../types";

export type Language = "en" | "ar";
export type Mode = "light" | "dark";

interface ThemeContextProps {
  mode: Mode;
  toggleMode: () => void;
  lang: Language;
  toggleLang: () => void;
  translate: (key: string) => string;
  userToken: string | null;
  userProfile: UserProfile | null;
  loginUser: (token: string, profile: UserProfile) => void;
  logoutUser: () => void;
  updateUserProfile: (profile: UserProfile | null) => void;
  apiConnected: boolean;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

// Core translation dictionary for premium bilingual SaaS vibe
const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    // Brand & Slogan
    brand: "DataPulse AI",
    tagline: "Unleash Deeper Insight from Any Document",
    arabic: "العربية",
    english: "English",
    pricing: "Pricing",
    testimonials: "Testimonials",
    features: "Features",
    login: "Log In",
    logout: "Log Out",
    register: "Get Started Free",
    heroTitle: "Understand complex datasets in seconds with AI.",
    heroSubtitle: "Upload your PDFs, Excel files, CSVs, or Word documents. Get instant summaries, interactive charts, and chat with your datasets instantly.",
    freeSlogan: "Start Free",
    trialNoCard: "No credit card required. Includes 5 analyses/month.",
    
    // SaaS Landing Metrics
    clientsMetric: "12,000+ files processed",
    speedMetric: "< 3s average loading time",
    accuracyMetric: "99.4% precision insight",

    // Dashboard navigation
    dash: "Workspace Dashboard",
    uploadTitle: "Drop Your Files Here",
    uploadSubtitle: "Support PDF, XLSX, CSV, DOCX (up to 15MB)",
    multiFileHelp: "Feel free to upload multiple files together to cross-correlate them.",
    historyTitle: "Analyzed Datasets",
    analyzeBtn: "Analyze Selected Documents",
    analyzingText: "Synthesizing deep metrics with Gemini AI...",
    recentFiles: "Your Data Library",
    fileSize: "Size",
    fileType: "Type",
    actions: "Actions",
    noFilesYet: "Your library is empty. Let's upload some files to start!",
    
    // Analysis Page
    insightsTab: "AI Recommendations & Trends",
    chartsTab: "Interactive Visual Charts",
    chatTab: "Doc-Chat Q&A Window",
    backToDash: "← Back to Dashboard",
    downloadReport: "Download PDF Report",
    downloadExcel: "Download Excel Summary",
    askedDocTitle: "Ask doc anything...",
    sendMsg: "Send",
    modelTyping: "DataPulse analyzing...",
    noDataSelected: "Select a historically analyzed record from your dashboard to begin interactive review.",
    
    // Limits and paywall
    usageLimit: "Monthly Usage Limits",
    freePlanStatus: "Free Tier Plan",
    proPlanStatus: "Pro Ultra Plan",
    upgradeBtn: "Upgrade to Pro",
    upgradeDesc: "Unlock unlimited document analyses, PDF exports, and multi-file correlation for just $19/month.",
    limitWarning: "You reached the limit of 5 monthly free documents. Click upgrade to Pro to unlock unlimited processing!",
    resetSucceed: "Limits reset for local simulation!",

    // Settings
    apiStatus: "Gemini API Configuration",
    apiActive: "Secure Native API Connected",
    apiMissing: "Offline Simulation Mode (Setup Required)",
    howToConnect: "To unlock full-scale AI analysis, ensure GEMINI_API_KEY environment variable is defined in .env or the Secrets panel.",
    profile: "User Profile Options",
    languageSelect: "Application Language Mode"
  },
  ar: {
    // Brand & Slogan
    brand: "داتا بالس AI",
    tagline: "أطلق العنان لرؤى أعمق من أي مستند",
    arabic: "العربية",
    english: "English",
    pricing: "الأسعار",
    testimonials: "أراء العملاء",
    features: "المميزات",
    login: "تسجيل الدخول",
    logout: "تسجيل الخروج",
    register: "ابدأ مجاناً",
    heroTitle: "افهم ملفات البيانات المعقدة في ثوانٍ بالذكاء الاصطناعي.",
    heroSubtitle: "قم بتحميل ملفات PDF أو Excel أو CSV أو Word. احصل على ملخصات فورية ورسوم بيانية تفاعلية وتحدث مع ملفاتك مباشرة.",
    freeSlogan: "ابدأ مجاناً",
    trialNoCard: "لا توجد حاجة لبطاقة ائتمان. يتضمن 5 عمليات تحليل شهرياً.",
    
    // SaaS Landing Metrics
    clientsMetric: "أكثر من 12,000 ملف تم تحليله",
    speedMetric: "متوسط وقت تحميل أقل من 3 ثوانٍ",
    accuracyMetric: "دقة استخراج رؤى ونتائج بنسبة 99.4%",

    // Dashboard navigation
    dash: "لوحة تحكم مساحة العمل",
    uploadTitle: "اسحب ملفاتك هنا لتحميلها",
    uploadSubtitle: "ندعم ملفات PDF, XLSX, CSV, DOCX (حتى 15 ميجابايت)",
    multiFileHelp: "يمكنك تحميل عدة ملفات معًا للربط بينها والمقارنة.",
    historyTitle: "البيانات التي تم تحليلها",
    analyzeBtn: "تحليل المستندات المحددة",
    analyzingText: "جاري استخراج الرؤى العميقة بواسطة Gemini AI...",
    recentFiles: "مكتبة بياناتك",
    fileSize: "الحجم",
    fileType: "النوع",
    actions: "الإجراءات",
    noFilesYet: "مكتبتك فارغة. قم بتحميل الملفات للبدء فوراً!",
    
    // Analysis Page
    insightsTab: "توصيات وملاحظات الذكاء الاصطناعي",
    chartsTab: "رسوم بيانية تفاعلية",
    chatTab: "نافذة الأسئلة والأجوبة مع الملف",
    backToDash: "← العودة إلى لوحة التحكم",
    downloadReport: "تنزيل تقرير PDF",
    downloadExcel: "تنزيل ملخص Excel",
    askedDocTitle: "اسأل المستند عن أي شيء...",
    sendMsg: "إرسال",
    modelTyping: "جاري تحليل داتا بالس...",
    noDataSelected: "يرجى تحديد تحليل سابق في لوحة التحكم لبدء المراجعة التفاعلية.",
    
    // Limits and paywall
    usageLimit: "الحدود الشهرية للاستخدام",
    freePlanStatus: "الخطة المجانية",
    proPlanStatus: "الخطة الاحترافية المؤهلة",
    upgradeBtn: "الترقية إلى الخطة الاحترافية",
    upgradeDesc: "افتح تحليلات ملفات غير محدودة، وتصدير تقارير PDF، والمقارنة المتبادلة لعدة ملفات مقابل 19 دولاراً شهرياً فقط.",
    limitWarning: "لقد وصلت إلى حد الاستخدام المجاني وهو 5 مستندات شهرياً. قم بالترقية للوصول إلى عدد تحليلات غير محدود!",
    resetSucceed: "تمت إعادة تعيين التجربة بنجاح للمحاكاة المحلية!",

    // Settings
    apiStatus: "إعدادات الربط بـ Gemini API",
    apiActive: "مستكشف الذكاء الاصطناعي الآمن متصل",
    apiMissing: "وضع المحاكاة دون اتصال (يتطلب الإعداد)",
    howToConnect: "لتفعيل التحليلات الكاملة، يرجى ملء مفتاح GEMINI_API_KEY في ملف .env أو في لوحة التحكم الخاصة بالSecrets.",
    profile: "ملف المستخدم الشخصي",
    languageSelect: "لغة التطبيق"
  }
};

import { initSupabase, getSupabase } from "../lib/supabaseClient";

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<Mode>("dark"); // Default high-end dark
  const [lang, setLang] = useState<Language>("en");
  const [userToken, setUserToken] = useState<string | null>("default_user");
  const [userProfile, setUserProfile] = useState<UserProfile | null>({
    id: "00000000-0000-0000-0000-000000000000",
    email: "sandbox@datapulse.local",
    plan: "PRO" as any,
    usageCount: 0
  });
  const [apiConnected, setApiConnected] = useState<boolean>(true);

  // Initialize Supabase Auth listeners disabled to enforce open sandbox mode
  useEffect(() => {
    // No auth listeners needed for seamless default sandbox workspace
  }, []);

  const toggleMode = () => {
    setMode((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const toggleLang = () => {
    setLang((prev) => (prev === "en" ? "ar" : "en"));
  };

  const translate = (key: string) => {
    const dict = TRANSLATIONS[lang];
    return dict[key] || TRANSLATIONS["en"][key] || key;
  };

  const loginUser = (token: string, profile: UserProfile) => {
    setUserToken(token);
    setUserProfile(profile);
  };

  const logoutUser = async () => {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUserToken(null);
    setUserProfile(null);
  };

  const updateUserProfile = (profile: UserProfile | null) => {
    setUserProfile(profile);
  };

  // Adjust document RTL/LTR attributes dynamically
  useEffect(() => {
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang]);

  // Sync index body style classes
  useEffect(() => {
    if (mode === "dark") {
      document.documentElement.classList.add("dark");
      document.body.style.backgroundColor = "#0f172a"; // Slate 900
      document.body.style.color = "#f8fafc"; // Slate 50
    } else {
      document.documentElement.classList.remove("dark");
      document.body.style.backgroundColor = "#f8fafc"; // Slate 50
      document.body.style.color = "#0f172a"; // Slate 900
    }
  }, [mode]);

  return (
    <ThemeContext.Provider
      value={{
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
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useAppTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useAppTheme must be used within ThemeProvider");
  }
  return context;
};
