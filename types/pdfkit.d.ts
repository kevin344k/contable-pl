declare module "pdfkit" {
  type PDFKitOptions = {
    size?: string;
    margin?: number;
    bufferPages?: boolean;
  };

  class PDFDocument {
    constructor(options?: PDFKitOptions);
    fontSize(size: number): this;
    font(name: string): this;
    fillColor(color: string): this;
    strokeColor(color: string): this;
    lineWidth(width: number): this;
    text(
      text: string,
      x?: number,
      y?: number,
      options?: Record<string, unknown>,
    ): this;
    heightOfString(text: string, options?: Record<string, unknown>): number;
    moveDown(lines?: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    rect(x: number, y: number, w: number, h: number): this;
    roundedRect(
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number,
    ): this;
    fill(color?: string): this;
    stroke(color?: string): this;
    addPage(): this;
    on(event: "data", cb: (chunk: Buffer) => void): this;
    on(event: "end", cb: () => void): this;
    on(event: "pageAdded", cb: () => void): this;
    end(): void;
  }

  export = PDFDocument;
}
