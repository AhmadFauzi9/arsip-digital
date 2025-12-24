/**
 * arsip-digital/documentation/sidebars.js
 * @type {import('@docusaurus/plugin-content-docs').SidebarsConfig}
 */
const sidebars = {
  tutorialSidebar: [
    {
      type: "category",
      label: "Arsip Digital",
      collapsed: false,
      items: [
        // sidebar_position: 1
        "Arsip-Digital/master_protocol_documentation",

        // sidebar_position: 2
        {
          type: "category",
          label: "backend",
          items: [
            // sidebar_position: 3
            "Arsip-Digital/backend/env",

            // sidebar_position: 4
            {
              type: "category",
              label: "config",
              items: [
                // sidebar_position: 5
                "Arsip-Digital/backend/config/env",
                // sidebar_position: 6
                "Arsip-Digital/backend/config/db",
                // sidebar_position: 7
                "Arsip-Digital/backend/config/redis",
              ],
            },

            // sidebar_position: 8
            "Arsip-Digital/backend/main",

            // sidebar_position: 9
            {
              type: "category",
              label: "models",
              items: [
                // sidebar_position: 10
                "Arsip-Digital/backend/models/users",
                // sidebar_position: 11
                "Arsip-Digital/backend/models/siswa",
                // sidebar_position: 12
                "Arsip-Digital/backend/models/guru",
                // sidebar_position: 13
                "Arsip-Digital/backend/models/master_jabatan",
              ],
            },

            // sidebar_position: 14
            {
              type: "category",
              label: "routes",
              items: [
                // sidebar_position: 15
                "Arsip-Digital/backend/routes/routes",
                // sidebar_position: 16
                "Arsip-Digital/backend/routes/authRoutes",
              ],
            },

            // sidebar_position: 17
            {
              type: "category",
              label: "middleware",
              items: [
                // sidebar_position: 18
                "Arsip-Digital/backend/middleware/cors",
                // sidebar_position: 19
                "Arsip-Digital/backend/middleware/authMiddleware",
                // sidebar_position: 20
                "Arsip-Digital/backend/middleware/roleMiddleware",
              ],
            },

            // sidebar_position: 21
            {
              type: "category",
              label: "controllers",
              items: [
                {
                  type: "category",
                  label: "arsip_ijazahs",
                  items: [
                    // sidebar_position: 22
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/uploadSatuanIjazahController",
                    // sidebar_position: 43
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/uploadBatchIjazahController",
                    // sidebar_position: 48
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/getListIjazahController",
                  ],
                },
                // sidebar_position: 23
                "Arsip-Digital/backend/controllers/authController",
                // sidebar_position: 24
                "Arsip-Digital/backend/controllers/usersController",
                // sidebar_position: 44
                "Arsip-Digital/backend/controllers/statusBatchController",
              ],
            },

            // sidebar_position: 25
            {
              type: "category",
              label: "helper",
              items: [
                // sidebar_position: 26
                "Arsip-Digital/backend/helper/dropbox-oauth",
              ],
            },
          ],
        },

        // sidebar_position: 27
        {
          type: "category",
          label: "frontend",
          items: [
            {
              type: "category",
              label: "src",
              items: [
                // sidebar_position: 28
                {
                  type: "category",
                  label: "components",
                  items: [
                    // sidebar_position: 29
                    "Arsip-Digital/frontend/src/components/Sidebar",
                    // sidebar_position: 40
                    "Arsip-Digital/frontend/src/components/Modal",
                    {
                      type: "category",
                      label: "arsip_ijazah",
                      items: [
                        // sidebar_position: 30
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/UploadIjazahForm",
                        // sidebar_position: 41
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/UploadBatchForm",
                      ],
                    },
                  ],
                },

                // ✅ NEW: Frontend/Src - utils
                // sidebar_position: 31
                {
                  type: "category",
                  label: "utils",
                  items: [
                    // sidebar_position: 32
                    "Arsip-Digital/frontend/src/utils/config",
                    // sidebar_position: 33
                    "Arsip-Digital/frontend/src/utils/auth",
                    // sidebar_position: 39
                    "Arsip-Digital/frontend/src/utils/validation",
                    // sidebar_position: 46
                    "Arsip-Digital/frontend/src/utils/ijazahActionHandler",
                  ],
                },

                // sidebar_position: 34
                {
                  type: "category",
                  label: "app",
                  items: [
                    // ✅ NEW: app/api/ijazah/upload/route
                    {
                      type: "category",
                      label: "api",
                      items: [
                        {
                          type: "category",
                          label: "ijazah",
                          items: [
                            {
                              type: "category",
                              label: "upload",
                              items: [
                                // sidebar_position: 35
                                "Arsip-Digital/frontend/src/app/api/ijazah/upload/route",
                              ],
                            },
                            {
                              type: "category",
                              label: "upload_batch",
                              items: [
                                // sidebar_position: 42
                                "Arsip-Digital/frontend/src/app/api/ijazah/upload_batch/route",
                              ],
                            },
                            {
                              type: "category",
                              label: "list",
                              items: [
                                // sidebar_position: 47
                                "Arsip-Digital/frontend/src/app/api/ijazah/list/route",
                              ],
                            },
                          ],
                        },
                      ],
                    },

                    // sidebar_position: 36
                    {
                      type: "category",
                      label: "(dashboard)",
                      items: [
                        {
                          type: "category",
                          label: "home",
                          items: [
                            // sidebar_position: 37
                            "Arsip-Digital/frontend/src/app/(dashboard)/home/page",
                          ],
                        },
                        {
                          type: "category",
                          label: "upload_ijazah",
                          items: [
                            // sidebar_position: 38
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
