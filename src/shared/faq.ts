export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Is it really free?',
    a: 'Yes. There is no account, no watermark, no page limit per day and no paid tier. The tool runs in your browser, so it costs nothing to serve.',
  },
  {
    q: 'Are my labels uploaded anywhere?',
    a: 'No. Your PDFs and images are read and cropped on your own device. Nothing about a label, including addresses and tracking numbers, is sent to a server.',
  },
  {
    q: 'Does cropping change the barcode or address?',
    a: 'No. PDF labels stay vector: the cropped page is placed onto the new label size without redrawing, so barcodes, text and addresses are unchanged and print sharp.',
  },
  {
    q: 'What files can I use?',
    a: 'PDF labels from any carrier or marketplace, plus PNG, JPG, WebP, GIF and BMP images such as screenshots. Multi-page PDFs and several files at once are both supported.',
  },
  {
    q: 'What if the crop misses part of the label?',
    a: 'Drag the crop box or its corners on the preview, or use the arrow keys on the focused box. Reset returns it to the detected area, and the safety margin setting adds extra room.',
  },
  {
    q: 'How do I print it at the right size?',
    a: 'Open the PDF and print at 100% or Actual Size with the paper set to your label size, such as 4 × 6 in or 100 × 150 mm. Turning off Fit to Page keeps barcodes at their true scale.',
  },
];
