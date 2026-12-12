/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,

  // Ship the library page text (built by scripts/build-library-text.py)
  // with the AI Q&A route so it can search the documents
  outputFileTracingIncludes: {
    '/api/ai/chat': ['./data/library-text/**/*'],
    // TGS suggestions: the TMP drawing register and selection checklist text
    '/api/ai/suggest-tgs': [
      './public/library/mrwa/tmp/tgs-index.json',
      './data/library-text/mrwa-tmp-wheatbelt-0922-part1.json',
    ],
    // Fallbacks when Main Roads' map server is down (src/lib/mrwa-arcgis.ts)
    '/api/gps': ['./data/road-regions.json'],
    '/api/roads': [
      './data/road-regions.json',
      './data/state-road-names.json',
      './public/data/speed-zones.json',
      './public/data/pavement-data.json',
    ],
    '/api/traffic': [
      './data/road-regions.json',
      './data/state-road-names.json',
      './public/data/traffic-data.json',
    ],
  },

  // Allow cross-origin requests from preview environment
  allowedDevOrigins: ['.space.z.ai'],

  // Bundle optimization - reduce initial load time
  experimental: {
    // Optimize barrel exports from these packages (reduces bundle size)
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
    ],
  },

  // Security headers
  async headers() {
    return [
      {
        // Apply to all routes
        source: '/:path*',
        headers: [
          // Prevent clickjacking
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          // Prevent MIME type sniffing
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Enable XSS protection
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          // Referrer policy
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // Permissions policy - limit features
          {
            key: 'Permissions-Policy',
            value: [
              'geolocation=(self)',
              'camera=()',
              'microphone=()',
              'payment=()',
              'usb=()',
              'magnetometer=()',
              'gyroscope=()',
            ].join(', '),
          },
          // Content Security Policy
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data:",
              "connect-src 'self' https: wss:",
              "media-src 'self' blob:",
              "object-src 'none'",
              "frame-src 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
