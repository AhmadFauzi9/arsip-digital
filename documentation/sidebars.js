/**
 * @type {import('@docusaurus/plugin-content-docs').SidebarsConfig}
 */
const sidebars = {
  tutorialSidebar: [
    {
      type: "category",
      label: "Arsip Digital",
      collapsed: false, // Folder utama terbuka secara default
      items: [
        "Arsip-Digital/master_protocol_documentation",
        // --- FOLDER BACKEND ---
        {
          type: "category",
          label: "backend",
          items: [
            "Arsip-Digital/backend/env",
            {
              type: "category",
              label: "config",
              items: [
                "Arsip-Digital/backend/config/env",
                "Arsip-Digital/backend/config/db",
                "Arsip-Digital/backend/config/redis",
              ],
            },
            "Arsip-Digital/backend/main",
            {
              type: "category",
              label: "models",
              items: [
                "Arsip-Digital/backend/models/users",
                "Arsip-Digital/backend/models/siswa",
                "Arsip-Digital/backend/models/guru",
                "Arsip-Digital/backend/models/master_jabatan",
              ],
            },
            {
              type: "category",
              label: "routes",
              items: [
                "Arsip-Digital/backend/routes/routes",
                "Arsip-Digital/backend/routes/authRoutes",
              ],
            },
            {
              type: "category",
              label: "middleware",
              items: [
                "Arsip-Digital/backend/middleware/cors",
                "Arsip-Digital/backend/middleware/authMiddleware",
                "Arsip-Digital/backend/middleware/roleMiddleware",
              ],
            },
            {
              type: "category",
              label: "controllers",
              items: [
                {
                  type: "category",
                  label: "arsip_ijazahs",
                  items: [
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/uploadSatuanIjazahController",
                  ],
                },
                "Arsip-Digital/backend/controllers/authController",
                "Arsip-Digital/backend/controllers/usersController",
              ],
            },
            {
              type: "category",
              label: "helper",
              items: ["Arsip-Digital/backend/helper/dropbox-oauth"],
            },
          ],
        },

        // --- FOLDER FRONTEND ---
        {
          type: "category",
          label: "frontend",
          items: [
            {
              type: "category",
              label: "src",
              items: [
                {
                  type: "category",
                  label: "components",
                  items: ["Arsip-Digital/frontend/src/components/Sidebar"],
                },
                {
                  type: "category",
                  label: "app",
                  items: [
                    {
                      type: "category",
                      label: "(dashboard)",
                      items: [
                        {
                          type: "category",
                          label: "home",
                          items: [
                            "Arsip-Digital/frontend/src/app/(dashboard)/home/page",
                          ],
                        },
                        {
                          type: "category",
                          label: "upload_ijazah",
                          items: [
                            "Arsip-Digital/frontend/src/app/(dashboard)/upload_ijazah/page",
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export default sidebars;
