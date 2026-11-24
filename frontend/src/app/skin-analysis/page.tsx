"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { 
  Camera, 
  Upload, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  RefreshCw, 
  MessageSquare, 
  ShoppingBag,
  ShieldCheck,
  Sun,
  Moon,
  Info,
  ChevronRight,
  UserCheck,
  Plus,
  X,
  Image as ImageIcon,
  Lock,
  Smartphone,
  Loader2
} from "lucide-react";
import { buildSkinChatProfile, sendSkinProfileToChat } from "@/lib/skin-chat";

interface DiagnosticCondition {
  name: string;
  severity: "Tốt" | "Nhẹ" | "Trung bình" | "Cảnh báo";
  score: number;
  detail: string;
}

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice?: number;
  discount?: number;
  category?: string;
  image?: string;
  description?: string;
}

interface SkinReport {
  overallScore: number | null;
  skinAge: number | null;
  warning?: string;
  skinType: string;
  skinTypeSource?: "quiz" | "model" | "gemini";
  skinAgeDetail?: string;
  skinAgeReason?: string | null;
  aiAvailable?: boolean;
  skinTypeDetail: string;
  concerns: string[];
  metrics: {
    moisture: number;
    oiliness: number;
    texture: number;
    pigmentation: number;
    sensitivity: number;
  };
  conditions: DiagnosticCondition[];
  summary: string;
  routineAdvice: {
    morning: string[];
    evening: string[];
  };
  recommendedProducts: ProductItem[];
}

// Bảng câu hỏi xác định loại da — id câu hỏi / đáp án phải khớp backend/src/services/skinQuiz.ts
const SKIN_QUIZ: Array<{ id: string; question: string; options: Array<{ value: string; label: string }> }> = [
  {
    id: "afterWash",
    question: "Khoảng 1–2 giờ sau khi rửa mặt (chưa bôi gì), da bạn cảm thấy thế nào?",
    options: [
      { value: "tight", label: "Căng, khô, có thể bong nhẹ" },
      { value: "comfortable", label: "Thoải mái, không khô không dầu" },
      { value: "tzone", label: "Trán, mũi hơi dầu; má bình thường hoặc khô" },
      { value: "oily", label: "Bóng dầu khắp mặt" },
    ],
  },
  {
    id: "midday",
    question: "Vào giữa trưa, mặt bạn trông như thế nào?",
    options: [
      { value: "matte", label: "Không bóng, có khi xỉn màu" },
      { value: "slight", label: "Hơi bóng nhẹ hoặc không bóng" },
      { value: "tzone", label: "Bóng ở trán, mũi, cằm" },
      { value: "shiny", label: "Bóng nhờn toàn mặt, phải thấm dầu" },
    ],
  },
  {
    id: "pores",
    question: "Lỗ chân lông của bạn trông thế nào?",
    options: [
      { value: "small", label: "Nhỏ, gần như không thấy" },
      { value: "visible", label: "Thấy nhẹ, không to" },
      { value: "tzone", label: "To rõ ở mũi và trán" },
      { value: "large", label: "To rõ khắp mặt" },
    ],
  },
  {
    id: "flaking",
    question: "Da bạn có hay bong tróc hoặc thô ráp không?",
    options: [
      { value: "often", label: "Thường xuyên" },
      { value: "seasonal", label: "Thỉnh thoảng, khi trời lạnh / hanh khô" },
      { value: "cheeks", label: "Chỉ ở vùng má" },
      { value: "never", label: "Hầu như không" },
    ],
  },
  {
    id: "sensitivity",
    question: "Da bạn có hay đỏ, châm chích hoặc ngứa khi dùng mỹ phẩm mới hay đổi thời tiết?",
    options: [
      { value: "often", label: "Thường xuyên" },
      { value: "sometimes", label: "Thỉnh thoảng" },
      { value: "rarely", label: "Hiếm khi / không bao giờ" },
    ],
  },
];

// Thu nhỏ ảnh trước khi gửi (ảnh điện thoại vài MB -> ~200KB) để tránh lỗi 413.
// Trả null nếu trình duyệt không đọc được ảnh (vd. HEIC trên Chrome) -> không gửi ảnh hỏng lên server.
function compressImage(src: string, maxSize = 1280, quality = 0.85): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(src);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const UNSUPPORTED_IMAGE_MSG =
  "Không đọc được ảnh này (có thể là ảnh HEIC của iPhone hoặc file bị hỏng). Vui lòng chọn ảnh JPG hoặc PNG — trên iPhone: Cài đặt > Camera > Định dạng > Tương thích nhất.";

export default function SkinAnalysisPage() {
  const [images, setImages] = useState<string[]>([]);
  const [userNotes, setUserNotes] = useState<string>("");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const quizComplete = SKIN_QUIZ.every((q) => quizAnswers[q.id]);
  const [loading, setLoading] = useState<boolean>(false);
  const [report, setReport] = useState<SkinReport | null>(null);
  const [activeTab, setActiveTab] = useState<"morning" | "evening">("morning");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Link mở lại trang bằng localhost khi đang xem qua http://IP-LAN trên máy tính (webcam chỉ chạy trên https/localhost)
  const [localhostUrl, setLocalhostUrl] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false);

  // Camera States & Refs
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isCameraLoading, setIsCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isFlashActive, setIsFlashActive] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Ensure stream connects to video element whenever camera modal becomes active
  useEffect(() => {
    if (isCameraActive && streamRef.current && videoRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      video.play()
        .then(() => setIsCameraLoading(false))
        .catch((e) => console.log("Video play error:", e));
    }
  }, [isCameraActive]);

  const startCamera = async () => {
    setErrorMsg(null);
    setLocalhostUrl(null);
    setCameraError(null);
    setPermissionDenied(false);

    // Trình duyệt chỉ cho dùng camera trực tiếp trên https hoặc localhost. Mở trang bằng http qua IP mạng LAN
    // (vd. từ điện thoại: http://192.168.x.x:3000) thì navigator.mediaDevices không tồn tại -> mở camera
    // của thiết bị qua ô chọn ảnh (capture), cách này vẫn chạy được trên điện thoại.
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      const ua = navigator.userAgent;
      const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      if (isMobile) {
        // Điện thoại: mở app camera qua ô chọn ảnh (capture) — không cần https
        setErrorMsg(
          "Trang đang mở qua http nên trình duyệt không cho bật camera ngay trên trang. Đã mở camera của điện thoại để bạn chụp ảnh."
        );
        triggerNativeCamera();
      } else {
        // Máy tính: input capture chỉ mở hộp chọn file, không bật webcam -> hướng dẫn mở bằng localhost
        setLocalhostUrl(`http://localhost:${window.location.port || "80"}${window.location.pathname}`);
        setErrorMsg(
          `Trình duyệt chỉ cho bật webcam khi trang mở bằng https hoặc localhost, còn bạn đang mở bằng địa chỉ ${window.location.host} (http). Nếu đây là máy đang chạy web, bấm nút bên dưới để mở lại bằng localhost rồi bấm Chụp bằng Camera.`
        );
      }
      return;
    }

    setIsCameraActive(true); // Open modal IMMEDIATELY for instant UI feedback
    setIsCameraLoading(true);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Trình duyệt của bạn không hỗ trợ truy cập webcam trực tiếp.");
      }

      let stream: MediaStream | null = null;
      
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }
        });
      } catch (e1) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      if (stream) {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play()
            .then(() => setIsCameraLoading(false))
            .catch((e) => console.log("Video play error:", e));
        }
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setIsCameraLoading(false);
      const isDenied = err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || err.message?.includes("Permission") || err.message?.includes("denied");
      
      if (isDenied) {
        setPermissionDenied(true);
        setCameraError("Trình duyệt đang CHẶN quyền sử dụng Camera (Permission Denied).");
      } else if (err.name === "NotFoundError" || err.name === "OverconstrainedError") {
        setCameraError("Không tìm thấy camera trên thiết bị này. Bạn có thể dùng nút tải ảnh từ thiết bị.");
      } else if (err.name === "NotReadableError" || err.name === "AbortError") {
        setCameraError("Camera đang được ứng dụng khác sử dụng (Zoom, Meet, Teams, OBS...). Hãy đóng ứng dụng đó rồi bấm Thử kết nối lại.");
      } else {
        setCameraError(err.message || "Không thể khởi động Camera. Bạn có thể sử dụng nút tải file.");
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
    setIsCameraLoading(false);
    setCameraError(null);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) {
      alert("Camera chưa sẵn sàng, vui lòng thử lại!");
      return;
    }

    // Trigger visual camera shutter flash effect
    setIsFlashActive(true);
    setTimeout(() => setIsFlashActive(false), 200);

    const width = video.videoWidth || video.clientWidth || 1280;
    const height = video.videoHeight || video.clientHeight || 720;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Flip horizontally to match mirrored video preview
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);

      if (images.length < 3) {
        compressImage(dataUrl).then((small) => {
          if (small) setImages((prev) => (prev.length < 3 ? [...prev, small] : prev));
        });
      }
    }

    setTimeout(() => {
      stopCamera();
    }, 150);
  };

  const handleMultipleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const availableSlots = 3 - images.length;
    if (availableSlots <= 0) {
      alert("Bạn chỉ được tải lên tối đa 3 ảnh.");
      return;
    }

    const selectedFiles = files.slice(0, availableSlots);
    selectedFiles.forEach((file) => {
      if (file.size > 8 * 1024 * 1024) {
        alert(`Ảnh ${file.name} vượt quá dung lượng 8MB`);
        return;
      }
      if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
        setErrorMsg(UNSUPPORTED_IMAGE_MSG);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const small = await compressImage(reader.result as string);
        if (!small) {
          setErrorMsg(UNSUPPORTED_IMAGE_MSG);
          return;
        }
        setImages((prev) => {
          if (prev.length < 3) {
            return [...prev, small];
          }
          return prev;
        });
      };
      reader.readAsDataURL(file);
    });

    e.target.value = "";
  };

  const triggerNativeCamera = () => {
    if (nativeCameraInputRef.current) {
      nativeCameraInputRef.current.click();
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAnalyze = async () => {
    if (images.length === 0) {
      setErrorMsg("Vui lòng tải lên hoặc chụp ít nhất 1 ảnh khuôn mặt để bắt đầu phân tích.");
      return;
    }
    setErrorMsg(null);
    setLocalhostUrl(null);
    setLoading(true);

    try {
      const res = await fetch("/api/skin-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Thứ tự trong list: chính diện, má trái, má phải
          images: { list: images },
          userNotes,
          quizAnswers,
        }),
      });

      if (!res.ok) {
        // Hiện đúng lý do server trả về (ảnh không đọc được, hệ thống bận...) thay vì một câu chung
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Không thể thực hiện phân tích da lúc này. Vui lòng thử lại!");
      }

      const data = await res.json();
      setReport(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Đã xảy ra lỗi khi phân tích da. Vui lòng thử lại!");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    stopCamera();
    setImages([]);
    setUserNotes("");
    setQuizAnswers({});
    setReport(null);
    setErrorMsg(null);
    setPermissionDenied(false);
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "Tốt":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Tốt 🌟</span>;
      case "Nhẹ":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">Mức nhẹ 💧</span>;
      case "Trung bình":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">Trung bình ⚠️</span>;
      case "Cảnh báo":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">Cần lưu ý 🚨</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">Theo dõi</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      
      {/* Hidden Native Camera Input Fallback */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleMultipleFileUpload}
        className="hidden"
      />

      <div className="max-w-6xl mx-auto space-y-10">

        {/* Hero Header */}
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 text-sm font-semibold border border-rose-200 dark:border-rose-900 shadow-sm animate-pulse">
            <Sparkles className="w-4 h-4" /> Lumi AI Skin Diagnostic Lab 3.0
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 bg-clip-text text-transparent">
            Phân tích tình trạng da
          </h1>
        </div>

        {!report ? (
          /* Form & Upload Section */
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-10 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-8">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-xl font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
                <Camera className="w-5 h-5 text-rose-500" /> 1. Tải ảnh hoặc Chụp ảnh khuôn mặt
              </h2>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300">
                {images.length} ảnh đã chọn
              </span>
            </div>

            {/* Error Message Box */}
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-900 dark:text-rose-300 flex items-center gap-3 text-sm font-semibold">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                <div className="space-y-3">
                  <span className="block">{errorMsg}</span>
                  {localhostUrl && (
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={localhostUrl}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                      >
                        <Camera className="w-4 h-4" /> Mở bằng localhost để dùng webcam
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setLocalhostUrl(null);
                        }}
                        className="text-xs font-semibold underline text-rose-700 dark:text-rose-300"
                      >
                        Đóng
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* FULL CENTERED CAMERA MODAL (Instant Response & Always Visible Video Element) */}
            {isCameraActive && (
              <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fade-in">
                <div className="w-full max-w-5xl h-[88vh] max-h-[760px] bg-slate-900 rounded-3xl p-6 sm:p-8 border border-rose-500/40 shadow-2xl flex flex-col justify-between relative overflow-hidden">
                  
                  {/* Camera Shutter Flash */}
                  {isFlashActive && (
                    <div className="absolute inset-0 bg-white z-50 animate-ping opacity-90 pointer-events-none" />
                  )}

                  {/* Modal Header */}
                  <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping" />
                      <span className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
                        <Camera className="w-6 h-6 text-rose-500" /> Camera Soi Da Trực Tiếp HD
                      </span>
                      <span className="hidden sm:inline-block text-xs font-semibold text-rose-300 bg-rose-950/90 px-3 py-1 rounded-full border border-rose-900/80">
                        Ảnh #{images.length + 1} / 3
                      </span>
                    </div>

                    <button
                      onClick={stopCamera}
                      className="p-2 rounded-full bg-slate-800 hover:bg-rose-600 text-white transition duration-200 shadow-md"
                      title="Đóng Camera"
                    >
                      <X className="w-6 h-6" />
                    </button>
                  </div>

                  {/* Camera Viewport Area */}
                  <div className="flex-1 w-full my-4 rounded-2xl overflow-hidden bg-black relative border-2 border-slate-800 flex items-center justify-center shadow-inner">
                    
                    {/* Live Video Feed - Always mounted and visible so browser renders video frame */}
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      onLoadedData={() => {
                        setIsCameraLoading(false);
                      }}
                      className="w-full h-full object-cover transform -scale-x-100 block"
                    />

                    {/* Loading Overlay */}
                    {isCameraLoading && !cameraError && (
                      <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center text-center space-y-3 p-4">
                        <Loader2 className="w-10 h-10 text-rose-500 animate-spin" />
                        <span className="text-sm font-semibold text-white/90">
                          Đang kết nối luồng Camera...
                        </span>
                        <span className="text-xs text-slate-400">
                          (Vui lòng chọn Cho phép / Allow nếu trình duyệt hỏi quyền truy cập máy ảnh)
                        </span>
                      </div>
                    )}

                    {/* Camera Error / Permission Denied Overlay */}
                    {cameraError && !isCameraLoading && (
                      <div className="absolute inset-0 bg-slate-900/95 backdrop-blur-md z-30 flex flex-col items-center justify-center p-6 text-center space-y-4">
                        <div className="w-14 h-14 rounded-full bg-rose-950/80 text-rose-500 flex items-center justify-center border border-rose-900">
                          <Lock className="w-7 h-7" />
                        </div>
                        <h3 className="text-lg font-bold text-white">
                          {permissionDenied ? "Quyền Camera đang bị chặn" : "Lỗi kết nối Camera"}
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed max-w-md">
                          {permissionDenied ? (
                            <>
                              Trình duyệt của bạn đang khóa quyền máy ảnh. Hãy bấm vào biểu tượng <strong>Ổ khóa 🔒</strong> ở đầu thanh địa chỉ web, đổi mục Camera sang <strong>Allow (Cho phép)</strong> rồi F5 lại trang.
                            </>
                          ) : (
                            cameraError
                          )}
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={startCamera}
                            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-2"
                          >
                            <RefreshCw className="w-4 h-4" /> Thử kết nối lại
                          </button>
                          <button
                            type="button"
                            onClick={triggerNativeCamera}
                            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-2"
                          >
                            <Smartphone className="w-4 h-4 text-purple-400" /> Dùng camera thiết bị
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Face Guide Overlay */}
                    {!isCameraLoading && !cameraError && (
                      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center z-10">
                        <div className="w-60 h-72 sm:w-72 sm:h-96 border-2 border-dashed border-rose-400/80 rounded-[50%] flex items-center justify-center shadow-[0_0_80px_rgba(244,63,94,0.3)]">
                          <span className="text-xs sm:text-sm text-white font-semibold bg-black/60 px-5 py-2 rounded-full backdrop-blur-md border border-white/20 shadow-xl">
                            Di chuyển khuôn mặt vào trong khung hình
                          </span>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Modal Footer Controls */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 shrink-0">
                    <span className="text-xs text-slate-400 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" /> Hệ thống chụp ảnh bảo mật HD của Lumi Beauty
                    </span>

                    <div className="flex items-center justify-center gap-6 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-sm transition"
                      >
                        Hủy
                      </button>

                      <button
                        type="button"
                        onClick={capturePhoto}
                        disabled={isCameraLoading || Boolean(cameraError)}
                        className="px-10 py-4 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-600 to-purple-600 hover:from-rose-600 hover:to-purple-700 text-white font-extrabold text-base shadow-2xl shadow-rose-500/40 hover:scale-105 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3 transition"
                      >
                        <Camera className="w-6 h-6 animate-pulse" /> Chụp Ảnh Ngay
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* Images Grid & Upload Box */}
            <div className="space-y-4">
              
              {/* Display Uploaded/Captured Thumbnails */}
              {images.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {images.map((imgSrc, idx) => (
                    <div key={idx} className="relative group border border-rose-200 dark:border-slate-800 rounded-2xl p-2 bg-white dark:bg-slate-950 shadow-sm hover:shadow-md transition flex flex-col justify-between h-60">
                      <div className="relative w-full h-full rounded-xl overflow-hidden">
                        <img
                          src={imgSrc}
                          alt={`Ảnh soi da ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute top-2 right-2 bg-slate-900/80 hover:bg-rose-600 text-white p-1.5 rounded-full transition shadow"
                          title="Xóa ảnh này"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <span className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-md text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                          Ảnh #{idx + 1}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Add more photo card if < 3 */}
                  {images.length < 3 && !isCameraActive && (
                    <div className="border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-center h-60 bg-slate-50/60 dark:bg-slate-950/20 space-y-4">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Thêm ảnh khác</span>
                      
                      <div className="flex flex-col sm:flex-row gap-2.5 w-full max-w-[220px]">
                        <label className="flex-1 py-2.5 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-rose-400 cursor-pointer flex items-center justify-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-sm transition">
                          <Upload className="w-4 h-4 text-rose-500" /> Tải file
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleMultipleFileUpload}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={startCamera}
                          className="flex-1 py-2.5 px-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-xl hover:bg-rose-100 text-rose-600 dark:text-rose-300 flex items-center justify-center gap-1.5 text-xs font-bold transition"
                        >
                          <Camera className="w-4 h-4" /> Camera
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Main Upload / Camera Dropzone when 0 images */}
              {images.length === 0 && !isCameraActive && (
                <div className="border-2 border-dashed border-rose-300 dark:border-rose-900/60 hover:border-rose-500 rounded-3xl p-8 sm:p-12 flex flex-col items-center justify-center text-center bg-rose-50/20 dark:bg-slate-950/30 transition-all space-y-6">
                  <div className="w-16 h-16 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center shadow-md">
                    <ImageIcon className="w-8 h-8" />
                  </div>

                  <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200">
                    Tải lên hoặc chụp ảnh khuôn mặt
                  </h3>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <label className="px-7 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-lg shadow-rose-500/20 cursor-pointer flex items-center gap-2.5 transition">
                      <Upload className="w-5 h-5" /> Tải ảnh từ thiết bị
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleMultipleFileUpload}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-7 py-3.5 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-sm shadow-md flex items-center gap-2.5 transition"
                    >
                      <Camera className="w-5 h-5 text-rose-400" /> Chụp bằng Camera
                    </button>
                  </div>
                </div>
              )}

            </div>

            {/* Skin Type Questionnaire */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-rose-500" /> 2. Câu hỏi bổ trợ cảm nhận làn da (Tùy chọn — hỗ trợ thêm cho phân tích ảnh)
                </h3>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300 shrink-0">
                  {Object.keys(quizAnswers).length}/{SKIN_QUIZ.length}
                </span>
              </div>
              {SKIN_QUIZ.map((q, qi) => (
                <fieldset key={q.id} className="space-y-2">
                  <legend className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    {qi + 1}. {q.question}
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const selected = quizAnswers[q.id] === opt.value;
                      return (
                        <label
                          key={opt.value}
                          className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm cursor-pointer transition ${
                            selected
                              ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-200"
                              : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-rose-300"
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={opt.value}
                            checked={selected}
                            onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                            className="accent-rose-600"
                          />
                          {opt.label}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            {/* Additional User Notes */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Info className="w-4 h-4 text-rose-500" /> 3. Mô tả tình trạng da hoặc cảm giác hiện tại (Tùy chọn)
              </label>
              <textarea
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                placeholder="Ví dụ: Da tôi bị rát nhẹ khi đi nắng, dạo này xuất hiện vết nám mờ ở má và hay nổi mụn mủ ở cằm..."
                className="w-full h-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none transition"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Bảo mật thông tin & hình ảnh 100%
              </div>
              <button
                onClick={handleAnalyze}
                disabled={loading || images.length === 0}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 text-white font-bold shadow-lg shadow-rose-500/25 hover:shadow-rose-500/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 transition flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>Lumi AI đang chẩn đoán...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Bắt đầu Phân Tích Da AI</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Report Section */
          <div className="space-y-10 animate-fade-in">
            {report.warning && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200 flex items-start gap-3 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <span>{report.warning}</span>
              </div>
            )}
            {report.aiAvailable === false && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200 flex items-start gap-3 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  Dịch vụ AI soi da đang tạm ngừng nên báo cáo này chỉ dựa trên câu trả lời của bạn và nhận xét tự động,
                  chưa có kết quả nhận diện mụn, đốm nâu, nếp nhăn từ ảnh. Vui lòng thử lại sau.
                </span>
              </div>
            )}
            
            {/* Top Overview Card */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-10 shadow-2xl border border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
              
              {/* Radial Score */}
              <div className="flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-3">
                <div className="relative w-36 h-36 flex items-center justify-center rounded-full bg-gradient-to-tr from-rose-500 via-pink-500 to-purple-600 p-1 shadow-xl">
                  <div className="w-full h-full bg-white dark:bg-slate-900 rounded-full flex flex-col items-center justify-center">
                    <span className="text-4xl font-black bg-gradient-to-r from-rose-600 to-purple-600 bg-clip-text text-transparent">
                      {report.overallScore ?? "—"}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">/ 100 Điểm</span>
                  </div>
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">Điểm Sức Khỏe Làn Da</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ước tính tuổi da: <strong className="text-rose-600 dark:text-rose-400">{report.skinAge != null ? `${report.skinAge} tuổi` : "chưa có"}</strong></p>
                  {/* Chỉ hiện khi tuổi da bị cộng thêm do dấu hiệu lão hóa, để khách biết vấn đề cần chăm sóc */}
                  {report.skinAge != null && report.skinAgeReason && (
                    <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">({report.skinAgeReason})</p>
                  )}
                </div>
              </div>

              {/* Primary Type & Concerns */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    Loại da chính: {report.skinType}
                  </span>
                  {report.concerns.map((c, i) => (
                    <span key={i} className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      • {c}
                    </span>
                  ))}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {report.skinTypeDetail}
                </p>

                {/* Chỉ báo khi dịch vụ AI ảnh tạm ngưng (loại da tạm tính từ câu hỏi); bình thường không cần ghi chú */}
                {report.skinTypeSource === "quiz" && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 text-rose-400" />
                    Dịch vụ AI xử lý ảnh tạm ngưng nên loại da đang tạm tính từ câu trả lời của bạn.
                  </p>
                )}

                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/50 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
                  <UserCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Nhận xét từ Bác sĩ Da liễu AI:</strong> {report.summary}
                  </div>
                </div>
              </div>
            </div>

            {/* 5 Metrics & Diagnostic Conditions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* 5 Percent Metrics */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-6">
                <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <Sparkles className="w-5 h-5 text-purple-500" /> 5 Chỉ số phân tích phần trăm
                </h3>

                <div className="space-y-4">
                  {[
                    { label: "Độ ẩm (Moisture)", value: report.metrics.moisture, color: "bg-blue-500" },
                    { label: "Độ dầu (Oiliness)", value: report.metrics.oiliness, color: "bg-amber-500" },
                    { label: "Độ mịn màng (Texture)", value: report.metrics.texture, color: "bg-emerald-500" },
                    { label: "Sắc tố & Nám (Pigmentation)", value: report.metrics.pigmentation, color: "bg-rose-500" },
                    { label: "Độ nhạy cảm (Sensitivity)", value: report.metrics.sensitivity, color: "bg-purple-500" },
                  ].map((m, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700 dark:text-slate-300">{m.label}</span>
                        <span className="text-slate-900 dark:text-slate-100 font-bold">{m.value}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ${m.color}`}
                          style={{ width: `${m.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conditions Breakdown */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-6">
                <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <AlertCircle className="w-5 h-5 text-rose-500" /> Chi tiết tình trạng da
                </h3>

                <div className="space-y-4 max-h-[320px] overflow-y-auto pr-1">
                  {report.conditions.map((cond, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{cond.name}</span>
                        {getSeverityBadge(cond.severity)}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {cond.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Skincare Routine Recommendations */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <h3 className="font-bold text-xl flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" /> Phác đồ Skincare khuyến nghị
                </h3>

                <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto">
                  <button
                    onClick={() => setActiveTab("morning")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                      activeTab === "morning"
                        ? "bg-white dark:bg-slate-900 text-amber-600 shadow-sm"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-500" /> Buổi sáng
                  </button>
                  <button
                    onClick={() => setActiveTab("evening")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                      activeTab === "evening"
                        ? "bg-white dark:bg-slate-900 text-indigo-600 shadow-sm"
                        : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    <Moon className="w-4 h-4 text-indigo-500" /> Buổi tối
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(activeTab === "morning" ? report.routineAdvice.morning : report.routineAdvice.evening).map((step, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="w-7 h-7 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-bold text-xs flex items-center justify-center">
                      {i + 1}
                    </span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 leading-relaxed">
                      {step}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Matching Products RAG Grid */}
            {report.recommendedProducts && report.recommendedProducts.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h3 className="font-bold text-xl flex items-center gap-2 text-slate-800 dark:text-slate-100">
                      <ShoppingBag className="w-6 h-6 text-rose-500" /> Sản phẩm được gợi ý riêng cho làn da bạn
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Được tự động truy vấn & lọc từ kho sản phẩm chính hãng của Lumi Beauty</p>
                  </div>
                  <Link
                    href="/shop"
                    className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  >
                    Xem tất cả trên Cửa hàng <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {report.recommendedProducts.map((p) => (
                    <div
                      key={p.id}
                      className="group bg-slate-50 dark:bg-slate-950 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 hover:shadow-lg transition flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        {p.image && (
                          <div className="relative w-full h-44 rounded-xl overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center">
                            <img src={p.image} alt={p.name} className="max-h-full object-contain group-hover:scale-105 transition" />
                            {p.discount && (
                              <span className="absolute top-2 left-2 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                                -{p.discount}%
                              </span>
                            )}
                          </div>
                        )}
                        <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 line-clamp-2 hover:text-rose-600 transition">
                          <Link href={`/product/${p.slug}`}>{p.name}</Link>
                        </h4>
                        {p.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {p.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-sm text-rose-600 dark:text-rose-400">
                            {p.price.toLocaleString("vi-VN")} đ
                          </span>
                          {p.comparePrice && (
                            <span className="text-xs text-slate-400 line-through ml-2">
                              {p.comparePrice.toLocaleString("vi-VN")} đ
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/product/${p.slug}`}
                          className="px-4 py-2 rounded-xl bg-pink-700 text-white text-sm font-bold shadow-sm shadow-pink-700/30 hover:bg-pink-800 transition"
                        >
                          Chi tiết
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bi-directional Chatbot Sync & Action Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-rose-500 via-pink-600 to-purple-600 p-6 sm:p-8 rounded-3xl text-white shadow-xl">
              <div className="space-y-1 text-center sm:text-left">
                <h3 className="font-extrabold text-xl flex items-center justify-center sm:justify-start gap-2">
                  <MessageSquare className="w-6 h-6" /> Bạn cần giải đáp thêm về kết quả phân tích?
                </h3>
                <p className="text-xs sm:text-sm opacity-90">
                  Gửi kết quả này cho Lumi AI để được tư vấn sản phẩm theo đúng làn da của bạn, không cần mô tả lại.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={() => sendSkinProfileToChat(buildSkinChatProfile(report))}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white text-pink-700 font-bold text-sm hover:bg-pink-50 transition shadow-lg shadow-pink-900/30 flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" /> Hỏi Lumi AI về kết quả này
                </button>
                <button
                  onClick={handleReset}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white/10 backdrop-blur-md hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/20 transition"
                >
                  <RefreshCw className="w-4 h-4" /> Phân tích lại
                </button>
                <Link
                  href="/shop"
                  className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-pink-700 text-white font-bold text-sm border border-white/40 hover:bg-pink-800 transition shadow-lg shadow-pink-900/30 flex items-center justify-center gap-2"
                >
                  Xem cửa hàng <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
