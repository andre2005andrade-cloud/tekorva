import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { Layout } from "@/components/Layout";
import { LANGS, DEFAULT_LANG } from "@/i18n/LanguageContext";
import Home from "@/pages/Home";
import Servicos from "@/pages/Servicos";
import Sobre from "@/pages/Sobre";
import Contactos from "@/pages/Contactos";
import Orcamento from "@/pages/Orcamento";
import Legal from "@/pages/Legal";
import RepairStatus from "@/pages/RepairStatus";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminPanel from "@/pages/admin/AdminPanel";
import PrintRequest from "@/pages/admin/PrintRequest";
import QuoteDocument from "@/pages/admin/QuoteDocument";

function preferredLang() {
  try {
    const saved = localStorage.getItem("tekorva_lang");
    if (LANGS.includes(saved)) return saved;
  } catch (e) {
    /* ignore */
  }
  return DEFAULT_LANG;
}

function LangGuard({ children }) {
  const lang = window.location.pathname.split("/")[1];
  if (!LANGS.includes(lang)) return <Navigate to={`/${preferredLang()}`} replace />;
  try {
    localStorage.setItem("tekorva_lang", lang);
  } catch (e) {
    /* ignore */
  }
  return children;
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to={`/${preferredLang()}`} replace />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/imprimir/:kind/:id" element={<PrintRequest />} />
          <Route path="/admin/orcamento/:id" element={<QuoteDocument />} />
          <Route path="/:lang" element={<LangGuard><Layout /></LangGuard>}>
            <Route index element={<Home />} />
            <Route path="servicos" element={<Servicos />} />
            <Route path="sobre" element={<Sobre />} />
            <Route path="contactos" element={<Contactos />} />
            <Route path="orcamento" element={<Orcamento />} />
            <Route path="legal/:doc" element={<Legal />} />
            <Route path="estado-reparacao" element={<RepairStatus />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster theme="dark" position="top-right" richColors />
    </div>
  );
}

export default App;
