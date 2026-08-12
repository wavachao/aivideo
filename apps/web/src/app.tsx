import { Route, Routes } from "react-router-dom";

import { EditorRoute } from "./routes/editor.js";
import { HomeRoute } from "./routes/home.js";
import { NewProjectRoute } from "./routes/new-project.js";
import { RenderFrameRoute } from "./routes/render-frame.js";
import { StoryboardRoute } from "./routes/storyboard.js";

const NotFoundRoute = () => (
  <main className="centered-page">
    <p className="eyebrow">404</p>
    <h1>页面不存在</h1>
    <a className="button button-primary" href="/">
      返回首页
    </a>
  </main>
);

export const App = () => (
  <Routes>
    <Route path="/" element={<HomeRoute />} />
    <Route path="/projects/new" element={<NewProjectRoute />} />
    <Route
      path="/projects/:projectId/storyboard"
      element={<StoryboardRoute />}
    />
    <Route path="/projects/:projectId/editor" element={<EditorRoute />} />
    <Route
      path="/__render/:revisionId/:compositionId"
      element={<RenderFrameRoute />}
    />
    <Route path="*" element={<NotFoundRoute />} />
  </Routes>
);
