// api/analyze.js
// Vercel Serverless Function — proxies image to Anthropic Claude API
// API Key is stored in Vercel Environment Variables (never exposed to browser)

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // CORS — allow any origin (since this is your own tool)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const { imageBase64, mimeType } = req.body;

  if (!imageBase64 || !mimeType) {
    return res.status(400).json({ error: 'Missing imageBase64 or mimeType' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured on server' });
  }

  const prompt = `You are analyzing a garment 2D placement diagram image.
Extract ONLY these specific data points and return VALID JSON (no markdown, no code fences, raw JSON only):

{
  "style_name": "the style code shown at top (e.g. WCG3015NA or IOWDAY01)",
  "seam_note": "text in parentheses after style name, e.g. NO seam allowance",
  "sizes": ["list of size labels shown, in order, e.g. XS, S, M, L, XL, XXL"],
  "size_small_group": "label for smaller sizes group, e.g. XXS-S or XS-S",
  "size_small_w": "artwork width for smaller sizes (e.g. 1.99\\" or N/A if not shown)",
  "size_small_h": "artwork height for smaller sizes (e.g. 1.41\\" or N/A if not shown)",
  "size_large_group": "label for larger sizes group, e.g. M-XL or M-XXL",
  "size_large_w": "artwork width for larger sizes (e.g. 2.17\\" or N/A if not shown)",
  "size_large_h": "artwork height for larger sizes (e.g. 1.57\\" or N/A if not shown)",
  "row1_label": "first measurement row label (e.g. Below CF Neck)",
  "row1": { "each size": "measurement value in fractional inches e.g. 2 3/4\\"" },
  "row2_label": "second measurement row label (e.g. From CF Placket)",
  "row2": { "each size": "measurement value in fractional inches" }
}

Rules:
- Use fractional notation like 1 3/4" not decimals
- List each size individually in row1 and row2 using the exact size labels found in the image
- If artwork W/H not shown, use "N/A"
- Return ONLY the JSON object, nothing else`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1200,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mimeType, data: imageBase64 } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Anthropic error:', err);
      return res.status(500).json({ error: 'Anthropic API error', detail: err });
    }

    const data = await response.json();
    const raw  = data.content?.find(b => b.type === 'text')?.text || '';
    const clean = raw.replace(/```json|```/g, '').trim();

    try {
      const parsed = JSON.parse(clean);
      return res.status(200).json({ success: true, result: parsed });
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr, '\nRaw:', raw);
      return res.status(500).json({ error: 'Failed to parse AI response', raw });
    }

  } catch (err) {
    console.error('Fetch error:', err);
    return res.status(500).json({ error: err.message });
  }
}
