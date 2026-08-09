import { Link } from "react-router-dom";

export const HomeRoute = () => (
  <main className="home-page">
    <nav className="page-header" aria-label="主导航">
      <span className="brand-mark">
        <span aria-hidden="true">S</span>
        SceneSVG
      </span>
      <Link className="button button-ghost" to="/projects/new">
        新建项目
      </Link>
    </nav>
    <section className="hero">
      <p className="eyebrow">STRUCTURED MOTION DESIGN</p>
      <h1>把叙事变成每一帧都可控的动态图形。</h1>
      <p>同一份场景结构驱动编辑、预览与导出。先从你的脚本开始。</p>
      <Link className="button button-primary" to="/projects/new">
        创建第一个项目 <span aria-hidden="true">→</span>
      </Link>
    </section>
  </main>
);
