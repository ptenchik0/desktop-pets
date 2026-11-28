/* SVG frames rendered once (librsvg via GdkPixbuf) and cached as GPU textures. */

const { GdkPixbuf, Clutter, Cogl } = imports.gi;

var FrameCache = class FrameCache {
    constructor(baseDir) {
        this._baseDir = baseDir;
        this._frames = new Map();
    }

    // Returns { content, width, height } for an SVG rendered with `scale` pixels per SVG unit,
    // so all frames of an animal keep the same proportions regardless of their canvas size.
    get(relPath, scale) {
        const key = `${relPath}@${scale}`;
        let frame = this._frames.get(key);
        if (frame)
            return frame;

        const path = this._baseDir.get_child(relPath).get_path();
        const [, svgWidth, svgHeight] = GdkPixbuf.Pixbuf.get_file_info(path);
        const pixbuf = GdkPixbuf.Pixbuf.new_from_file_at_scale(path,
            Math.max(1, Math.round(svgWidth * scale)),
            Math.max(1, Math.round(svgHeight * scale)),
            false);
        const content = new Clutter.Image();
        content.set_data(
            pixbuf.get_pixels(),
            pixbuf.get_has_alpha() ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888,
            pixbuf.get_width(),
            pixbuf.get_height(),
            pixbuf.get_rowstride());

        frame = { content, width: pixbuf.get_width(), height: pixbuf.get_height() };
        this._frames.set(key, frame);
        return frame;
    }

    clear() {
        this._frames.clear();
    }
};
