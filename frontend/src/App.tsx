import { Route, Routes } from "react-router";
import { AppLayout } from "./components/layout/AppLayout";
import { DownloadsProvider } from "./context/DownloadsProvider"
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SearchPage } from "./pages/SearchPage";
import { WatchPage } from "./pages/WatchPage";

export default function App() {
  return (
    <DownloadsProvider>
      <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="watch/:videoId" element={<WatchPage />} />
        <Route path="*" element={<NotFoundPage />} />
       </Route>
      </Routes>
     </DownloadsProvider>
  );
}