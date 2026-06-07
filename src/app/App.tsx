import { useState } from "preact/hooks";
import { AssessPage } from "@/pages/AssessPage";
import { ResultPage } from "@/pages/ResultPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { MaterialsPage } from "@/pages/MaterialsPage";

type Tab = "assess" | "history" | "materials";

/** 应用根组件：tab 导航 + 轻量视图路由。 */
export function App() {
  const [tab, setTab] = useState<Tab>("assess");
  // 当前查看的病例 id（非 null 时覆盖显示结果页）。
  const [viewingCase, setViewingCase] = useState<number | null>(null);
  // 用于强制重置评估向导（完成一次后开新评估）。
  const [assessKey, setAssessKey] = useState(0);

  function openResult(caseId: number) {
    setViewingCase(caseId);
  }

  function startNewAssessment() {
    setViewingCase(null);
    setAssessKey((k) => k + 1);
    setTab("assess");
  }

  function renderBody() {
    if (viewingCase !== null) {
      return <ResultPage caseId={viewingCase} onBack={() => setViewingCase(null)} />;
    }
    switch (tab) {
      case "assess":
        return <AssessPage key={assessKey} onComplete={openResult} />;
      case "history":
        return <HistoryPage onOpen={openResult} onNew={startNewAssessment} />;
      case "materials":
        return <MaterialsPage />;
    }
  }

  function switchTab(next: Tab) {
    setViewingCase(null);
    setTab(next);
  }

  return (
    <div class="app-shell">
      <header class="app-header">
        <div class="logo">康</div>
        <h1>康复伙伴</h1>
      </header>

      {renderBody()}

      <nav class="tab-bar">
        <button
          class={tab === "assess" && viewingCase === null ? "active" : ""}
          onClick={() => switchTab("assess")}
        >
          <span class="tab-icon">📝</span>
          评估
        </button>
        <button
          class={tab === "history" && viewingCase === null ? "active" : ""}
          onClick={() => switchTab("history")}
        >
          <span class="tab-icon">📋</span>
          历史
        </button>
        <button
          class={tab === "materials" && viewingCase === null ? "active" : ""}
          onClick={() => switchTab("materials")}
        >
          <span class="tab-icon">🎬</span>
          素材库
        </button>
      </nav>
    </div>
  );
}
