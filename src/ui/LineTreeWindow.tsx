// The tree of a creature line over whatever screen asked for it, the map and the battle too: the base creature and a road
// per direction, the way the stack went marked in words and by the frame. docs/mechanics/hero-screen.md#the-tree-of-a-line
import { useEffect } from "react";
import { closeLineTree, lineTree, useLineTree, type TreeNode } from "../app/lineTree";
import { t } from "../i18n";
import { More } from "./More";
import { Picture } from "./PaintedImage";
import { creaturePic } from "./pictures";

function Node({ node }: { node: TreeNode }) {
  return (
    <div className={`lt-node ${node.state ?? ""}`} data-creature={node.id} data-state={node.state ?? undefined}>
      <Picture image={creaturePic(node.id)} kind="small" />
      <span className="lt-text">
        <b>{node.name}</b>
        <span className="muted">{node.stage}</span>
        {node.traits.length > 0 ? <span className="lt-traits">{node.traits.join(", ")}</span> : null}
        {node.state ? <span className="lt-state">{t.lineTree[node.state]}</span> : null}
      </span>
    </div>
  );
}

export function LineTreeWindow() {
  const shown = useLineTree((s) => s.shown);
  const open = shown !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      closeLineTree();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);
  const tree = shown && lineTree(shown);
  if (!tree) return null;
  return (
    <div className="lt-backdrop">
      <section className="dialog lt-window" role="dialog" aria-modal="true" aria-label={tree.title}>
        <h2 className="dialog-title lt-title">{tree.title}</h2>
        <div className="lt-body">
          <Node node={tree.base} />
          <div className="lt-roads">
            {tree.roads.map((road) => (
              <div key={road.direction} className="lt-road" data-road={road.direction}>
                <h3 className="hs-h">{road.name}</h3>
                {road.nodes.map((node) => (
                  <Node key={node.id} node={node} />
                ))}
              </div>
            ))}
          </div>
          <More />
        </div>
        <div className="dialog-buttons">
          <button type="button" className="btn primary lt-close" onClick={closeLineTree}>
            {t.lineTree.close}
          </button>
        </div>
      </section>
    </div>
  );
}
