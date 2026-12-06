// Small shape helpers for round bodies moving around straight fences.

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function closestOnSegment(px, py, [x1, y1, x2, y2]) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
    return { x: x1 + dx * t, y: y1 + dy * t };
}

// Moves a body so its centre is at least `reach` from a point, and stops it moving further in.
export function pushOut(body, cx, cy, reach) {
    const ox = body.x - cx;
    const oy = body.y - cy;
    const d = Math.hypot(ox, oy);
    if (d >= reach || d < 0.001) return false;
    const nx = ox / d;
    const ny = oy / d;
    body.x = cx + nx * reach;
    body.y = cy + ny * reach;
    const inward = body.vx * nx + body.vy * ny;
    if (inward < 0) {
        body.vx -= inward * nx;
        body.vy -= inward * ny;
    }
    return true;
}

export function insidePolygon(x, y, points) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

export function centroid(points) {
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const y = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    return { x, y };
}

// The smallest convex outline around some points, going round clockwise on screen.
export function convexHull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
        const out = [];
        for (const p of list) {
            while (out.length >= 2 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
            out.push(p);
        }
        out.pop();
        return out;
    };
    return [...half(sorted), ...half([...sorted].reverse())];
}

// The box around some points.
export function bounds(points) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
