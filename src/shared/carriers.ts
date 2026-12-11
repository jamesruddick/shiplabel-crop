export type Carrier = {
  slug: string;
  name: string;
  summary: string;
  intro: string;
  tips: string[];
};

export const CARRIERS: Carrier[] = [
  {
    slug: 'usps',
    summary: 'Click-N-Ship and online postage labels',
    name: 'USPS',
    intro:
      'USPS Click-N-Ship and most online postage tools print the label on one half of a letter-size page, with a receipt or instructions on the other half. Drop the PDF here to keep just the label, sized for 4 × 6 thermal stock.',
    tips: [
      'Keep the full IMpb barcode and the tracking number inside the crop.',
      'Print at 100% or Actual Size so the barcode keeps its scale.',
      'Priority Mail Express labels need the whole label area, including the service banner.',
    ],
  },
  {
    slug: 'ups',
    summary: 'UPS.com shipping and return labels',
    name: 'UPS',
    intro:
      'UPS labels created online usually arrive as a letter-size page with the label on top and folding instructions below. Crop to the label and print it on 4 × 6 thermal labels or two to a page.',
    tips: [
      'Keep the MaxiCode, the 1Z tracking barcode and the service icon inside the crop.',
      'Return labels often include a receipt section; the detector skips it automatically.',
      'Use Rotate if your printer feeds labels sideways.',
    ],
  },
  {
    slug: 'fedex',
    summary: 'Ship Manager and return labels',
    name: 'FedEx',
    intro:
      'FedEx Ship Manager and FedEx returns produce a letter-size page with the label and a fold line. Crop the label away from the instructions and print it straight to a 4 × 6 thermal printer.',
    tips: [
      'Keep the full 2D barcode and the tracking number inside the crop.',
      'Labels printed in landscape are turned to fit portrait 4 × 6 stock automatically.',
      'Check that the routing code at the top of the label stays sharp in the preview.',
    ],
  },
  {
    slug: 'dhl',
    summary: 'Express and eCommerce, A4 or letter',
    name: 'DHL',
    intro:
      'DHL Express and DHL eCommerce labels often come on an A4 or letter page alongside waybill copies. Pull out the label and fit it to 4 × 6 in or 100 × 150 mm thermal stock.',
    tips: [
      'Choose 100 × 150 mm if your thermal labels are metric.',
      'Waybill copies on the same page can be added as separate labels if you need them.',
      'Keep the license plate barcode (JD number) complete.',
    ],
  },
  {
    slug: 'amazon',
    summary: 'Buy Shipping, returns and FBA labels',
    name: 'Amazon',
    intro:
      'Amazon Buy Shipping, return and FBA shipment labels are often letter-size PDFs. Crop each label to 4 × 6 or 4 × 4 for a thermal printer, with every page of a multi-label PDF handled in one go.',
    tips: [
      'Pages with two FBA box labels are split into separate labels automatically.',
      'Choose 4 × 4 in when your shipment requires square labels.',
      'Check every label in the preview before printing a large shipment.',
    ],
  },
  {
    slug: 'ebay',
    summary: 'Labels bought through eBay',
    name: 'eBay',
    intro:
      'eBay labels download as letter-size PDFs with the label on one half. Crop them to 4 × 6, or put two on a letter page to use half-sheet adhesive labels.',
    tips: [
      'Drop several label PDFs at once to crop a whole day of orders together.',
      'Choose 2 per Letter Page for half-sheet labels on an inkjet or laser printer.',
      'Keep the packing slip section out of the crop unless you want it printed.',
    ],
  },
  {
    slug: 'etsy',
    summary: 'Labels bought through Etsy',
    name: 'Etsy',
    intro:
      'Etsy shipping labels can be downloaded as letter-size PDFs that hold the label and order details. Crop the label to 4 × 6 for a thermal printer in a few seconds.',
    tips: [
      'If Etsy already offers a 4 × 6 PDF, the detector trims only the blank edges.',
      'Bulk-printed labels arrive as one PDF; every page is cropped in one pass.',
      'Use Whole Page detection if you want to keep the order details as well.',
    ],
  },
  {
    slug: 'shopify',
    summary: 'Shopify Shipping labels',
    name: 'Shopify',
    intro:
      'Shopify Shipping labels print as letter-size or 4 × 6 PDFs depending on your settings. Crop letter-size labels down to 4 × 6, or tidy the margins of labels that are already the right size.',
    tips: [
      'Bulk labels from Shopify arrive as one multi-page PDF; all pages are processed together.',
      'Packing slips on separate pages can be removed before downloading.',
      'Use the 2 per Letter Page layout to save paper on a regular printer.',
    ],
  },
  {
    slug: 'pirate-ship',
    summary: 'USPS and UPS labels, one or two per page',
    name: 'Pirate Ship',
    intro:
      'Pirate Ship offers several label formats, including letter-size pages with one or two labels. Crop each label to 4 × 6 for a thermal printer, or regroup labels two to a page.',
    tips: [
      'Pages with two labels, stacked or side by side, are split into separate labels automatically.',
      'Keep the full USPS or UPS barcode inside the crop.',
      'Print at 100% scale for scannable barcodes.',
    ],
  },
];

export function carrierBySlug(slug: string | undefined): Carrier | undefined {
  return CARRIERS.find(c => c.slug === slug);
}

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
    a: 'Open the PDF and print at 100% or Actual Size with the paper set to your label size, such as 4 × 6 in. Turning off Fit to Page keeps barcodes at their true scale.',
  },
];
