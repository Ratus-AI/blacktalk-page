"use client";

import { useEffect, useRef } from "react";

export function RadarPlot({ ratings }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    const center = 180;
    const radius = 121;
    const directions = ratings.map((_, index) => {
      const angle = (index * 2 * Math.PI) / ratings.length - Math.PI / 2;
      return { x: Math.cos(angle), y: Math.sin(angle) };
    });
    const point = (direction, fraction) => [
      center + radius * fraction * direction.x,
      center + radius * fraction * direction.y,
    ];
    const polygon = (points) => {
      context.beginPath();
      context.moveTo(...points[0]);
      for (const vertex of points.slice(1)) context.lineTo(...vertex);
      context.closePath();
    };

    context.scale(2, 2);
    context.lineJoin = "round";
    polygon(directions.map((direction) => point(direction, 1)));
    context.fillStyle = "#f7f4ff";
    context.fill();
    context.strokeStyle = "#cdc3eb";
    context.lineWidth = 1.35;
    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      polygon(directions.map((direction) => point(direction, fraction)));
      context.stroke();
    }
    context.beginPath();
    for (const direction of directions) {
      context.moveTo(center, center);
      context.lineTo(...point(direction, 1));
    }
    context.stroke();
    const scored = directions.map((direction, index) => point(direction, ratings[index].score / 100));
    polygon(scored);
    context.fillStyle = "#7658f04d";
    context.fill();
    context.strokeStyle = "#5136e8";
    context.lineWidth = 2.75;
    context.stroke();
    context.fillStyle = "#5136e8";
    for (const [x, y] of scored) {
      context.beginPath();
      context.arc(x, y, 4, 0, 2 * Math.PI);
      context.fill();
    }
  }, [ratings]);

  return (
    <div className="radar-plot">
      <canvas width="720" height="720" aria-hidden="true" ref={canvasRef} />
      <dl className="radar-labels">
        {ratings.map((axis) => (
          <div className={`radar-axis ${axis.id}`} key={axis.id}>
            <dt>{axis.name}</dt>
            <dd>
              {axis.score}
              <span className="sr-only"> 分，共 100 分</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
