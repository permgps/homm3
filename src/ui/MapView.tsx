import { useEffect, useRef } from "react";
import { controller } from "../app/controller";
import { MapRenderer } from "../render/MapRenderer";
import { showTileInfo } from "./dialogPictures";

/** Hosts the PixiJS canvas and wires it to the controller. */
export function MapView() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current!;
    const renderer = new MapRenderer();
    let alive = true;
    renderer
      .init(host, {
        onTileClick: (x, y) => controller.onTileClick(x, y),
        onTileInfo: (x, y) => showTileInfo(x, y),
        onTileHover: (tile) => controller.onTileHover(tile),
        onCameraChange: () => controller.notifyCamera(),
        onLongPress: () => controller.onLongPress(),
      })
      .then(() => {
        if (alive) controller.attach(renderer);
      });
    return () => {
      alive = false;
      controller.detach();
      renderer.destroy();
    };
  }, []);

  return <div ref={hostRef} className="map-host" />;
}
