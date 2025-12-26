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
                    // sidebar_position: 72
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/downloadIjazahController",
                    // sidebar_position: 73
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/deleteIjazahController",
                    // sidebar_position: 74
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/getListIjazahController",
                    // sidebar_position: 75
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/trashIjazahController",
                    // sidebar_position: 76
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/restoreIjazahController",
                    // sidebar_position: 77
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/restoreBatchIjazahController",
                    // sidebar_position: 78
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/updateIjazahController",
                    // sidebar_position: 79
                    "Arsip-Digital/backend/controllers/arsip_ijazahs/updateBatchIjazahController",
                  ],
                },
                // sidebar_position: 23
                "Arsip-Digital/backend/controllers/authController",
                // sidebar_position: 24
                "Arsip-Digital/backend/controllers/usersController",
                // sidebar_position: 44
                "Arsip-Digital/backend/controllers/statusBatchController",
                // sidebar_position: 71
                "Arsip-Digital/backend/controllers/viewFileController",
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
                    // sidebar_position: 50
                    "Arsip-Digital/frontend/src/components/Filters",
                    // sidebar_position: 53
                    "Arsip-Digital/frontend/src/components/Pagination",
                    // sidebar_position: 54
                    "Arsip-Digital/frontend/src/components/FloatingProgressBar",
                    {
                      type: "category",
                      label: "arsip_ijazah",
                      items: [
                        // sidebar_position: 30
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/UploadIjazahForm",
                        // sidebar_position: 41
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/UploadBatchForm",
                        // sidebar_position: 49
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/ActionButtons",
                        // sidebar_position: 51
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/ToolbarIjazahActions",
                        // sidebar_position: 52
                        "Arsip-Digital/frontend/src/components/arsip_ijazah/EditModal",
                      ],
                    },
                  ],
                },
                // sidebar_position: 55
                {
                  type: "category",
                  label: "context",
                  items: [
                    // sidebar_position: 56
                    "Arsip-Digital/frontend/src/context/SidebarContext",
                    // sidebar_position: 57
                    "Arsip-Digital/frontend/src/context/UploadContext",
                    // sidebar_position: 58
                    "Arsip-Digital/frontend/src/context/UserContext",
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
                    // sidebar_position: 59
                    "Arsip-Digital/frontend/src/utils/exportExcel",
                    // sidebar_position: 60
                    "Arsip-Digital/frontend/src/utils/filterAndSort",
                    // sidebar_position: 61
                    "Arsip-Digital/frontend/src/utils/formatter",
                    // sidebar_position: 62
                    "Arsip-Digital/frontend/src/utils/middleware",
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
                            {
                              type: "category",
                              label: "view",
                              items: [
                                // sidebar_position: 63
                                "Arsip-Digital/frontend/src/app/api/ijazah/view/[id]/[filename]/route",
                              ],
                            },
                            {
                              type: "category",
                              label: "download",
                              items: [
                                // sidebar_position: 64
                                "Arsip-Digital/frontend/src/app/api/ijazah/download/[id]/route",
                                {
                                  type: "category",
                                  label: "batch-zip",
                                  items: [
                                    // sidebar_position: 68
                                    "Arsip-Digital/frontend/src/app/api/ijazah/download/batch-zip/route",
                                  ],
                                },
                              ],
                            },
                            {
                              type: "category",
                              label: "delete",
                              items: [
                                // sidebar_position: 65
                                "Arsip-Digital/frontend/src/app/api/ijazah/delete/[id]/route",
                                {
                                  type: "category",
                                  label: "permanent",
                                  items: [
                                    // sidebar_position: 70
                                    "Arsip-Digital/frontend/src/app/api/ijazah/delete/permanent/[id]/route",
                                  ],
                                },
                              ],
                            },
                            {
                              type: "category",
                              label: "update",
                              items: [
                                // sidebar_position: 66
                                "Arsip-Digital/frontend/src/app/api/ijazah/update/[id]/route",
                                {
                                  type: "category",
                                  label: "batch",
                                  items: [
                                    // sidebar_position: 67
                                    "Arsip-Digital/frontend/src/app/api/ijazah/update/batch/route",
                                  ],
                                },
                              ],
                            },
                            {
                              type: "category",
                              label: "restore",
                              items: [
                                // sidebar_position: 69
                                "Arsip-Digital/frontend/src/app/api/ijazah/restore/[id]/route",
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
