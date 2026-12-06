import { Route, Routes } from "react-router";
import { AppLayout } from "./components/layout/AppLayout";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      {/* A route with no path is a "layout route": it renders AppLayout,
          and AppLayout's <Outlet /> renders whichever child route matched. */}
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {/* Step 2 adds /search, Step 4 adds /watch/:videoId */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}