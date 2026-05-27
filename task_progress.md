# Environment Check Fix Plan

- [ ] 1. Fix FFmpeg Windows build URL in guidance data + add direct download URLs
- [ ] 2. Create main process download handler (safe download to Downloads/Woden)
- [ ] 3. Add IPC bridge for open download page + download tool
- [ ] 4. Update preload with new bridges
- [ ] 5. Update electron-api.d.ts types
- [ ] 6. Update EnvironmentCheckWorkspace.tsx: confirmation dialog, download, completion UX
- [ ] 7. Update tests
- [ ] 8. Run validation: npx vitest run && npm run build