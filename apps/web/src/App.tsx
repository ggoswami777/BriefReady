import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ClarifyPage } from "./pages/ClarifyPage";
import { HomePage } from "./pages/HomePage";
import { WorkspacePage } from "./pages/WorkspacePage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/w/:id" element={<WorkspacePage />} />
        <Route path="/clarify/:slug" element={<ClarifyPage />} />
      </Routes>
    </BrowserRouter>
  );
}
