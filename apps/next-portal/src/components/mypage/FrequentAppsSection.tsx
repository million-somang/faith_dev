'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppLauncherWorkspace } from '@/hooks/useAppLauncherWorkspace';
import { AppCatalogPanel, CatalogPanelTab } from './AppCatalogPanel';
import { PhoneHomeScreen } from './PhoneHomeScreen';

export const FrequentAppsSection: React.FC = () => {
    const workspace = useAppLauncherWorkspace();
    const [catalogTab, setCatalogTab] = useState<CatalogPanelTab>('catalog');
    const [isMobileCatalogOpen, setIsMobileCatalogOpen] = useState<boolean>(false);

    const handleOpenMobileCatalog = (tab: CatalogPanelTab) => {
        setCatalogTab(tab);
        setIsMobileCatalogOpen(true);
    };

    useEffect(() => {
        if (!isMobileCatalogOpen || typeof document === 'undefined') return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsMobileCatalogOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isMobileCatalogOpen]);

    return (
        <div className="animate-fade-in space-y-4">
            {/* 토스트 알림 */}
            {workspace.toastMessage && (
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-900/95 text-white text-xs sm:text-sm font-extrabold shadow-xl border border-indigo-400/40">
                    {workspace.toastMessage}
                </div>
            )}

            {/* PC 2컬럼 (좌 스마트폰 목업 5 : 우 앱 카탈로그/관리 7) / 모바일 풀폭 런처 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 min-w-0">
                    <PhoneHomeScreen
                        layout={workspace.layout}
                        activePageIndex={workspace.activePageIndex}
                        setActivePageIndex={workspace.setActivePageIndex}
                        isEditMode={workspace.isEditMode}
                        setIsEditMode={workspace.setIsEditMode}
                        openFolder={workspace.openFolder}
                        openFolderState={workspace.openFolderState}
                        setOpenFolderState={workspace.setOpenFolderState}
                        totalItemCount={workspace.totalItemCount}
                        saveStatus={workspace.saveStatus}
                        onOpenApp={workspace.openApp}
                        onCreateEmptyFolder={workspace.createEmptyFolder}
                        onRenameFolder={workspace.renameFolder}
                        onDissolveFolder={workspace.dissolveFolder}
                        onMoveAppOutOfFolder={workspace.moveAppOutOfFolder}
                        onMoveAppIntoFolder={workspace.moveAppIntoFolder}
                        onWrapAppInNewFolder={workspace.wrapAppInNewFolder}
                        onReorderOrMergeInPage={workspace.reorderOrMergeInPage}
                        onDropAtPageEnd={workspace.dropAtPageEnd}
                        onMoveAppToDock={workspace.moveAppToDock}
                        onRemoveEntry={workspace.removeEntry}
                        onMoveEntryStep={workspace.moveEntryStep}
                        onMoveEntryToPage={workspace.moveEntryToPage}
                        onAddPage={workspace.addPage}
                        onRemoveEmptyPage={workspace.removeEmptyPage}
                        onOpenMobileCatalog={handleOpenMobileCatalog}
                    />
                </div>

                <div className="hidden lg:block lg:col-span-7 min-w-0">
                    <AppCatalogPanel
                        activeTab={catalogTab}
                        onTabChange={setCatalogTab}
                        catalogItems={workspace.allCatalogItems}
                        registeredCatalogKeys={workspace.registeredCatalogKeys}
                        isLoading={workspace.isLoading}
                        catalogError={workspace.catalogError}
                        currentWallpaper={workspace.layout.wallpaper}
                        onRetryCatalog={workspace.retryCatalogFetch}
                        onAddCatalogApp={workspace.addCatalogApp}
                        onAddCustomUrlApp={workspace.addCustomUrlApp}
                        onSelectWallpaper={workspace.setWallpaper}
                    />
                </div>
            </div>

            {/* 모바일·폴더블 전용 앱 카탈로그 / URL 추가 / 배경화면 모달 */}
            {isMobileCatalogOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="lg:hidden fixed inset-0 z-[70] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
                        onClick={() => setIsMobileCatalogOpen(false)}
                    >
                        <div
                            className="w-full max-w-2xl h-[min(86dvh,760px)] flex flex-col overflow-hidden rounded-3xl shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <AppCatalogPanel
                                activeTab={catalogTab}
                                onTabChange={setCatalogTab}
                                catalogItems={workspace.allCatalogItems}
                                registeredCatalogKeys={workspace.registeredCatalogKeys}
                                isLoading={workspace.isLoading}
                                catalogError={workspace.catalogError}
                                currentWallpaper={workspace.layout.wallpaper}
                                isModal
                                onClose={() => setIsMobileCatalogOpen(false)}
                                onRetryCatalog={workspace.retryCatalogFetch}
                                onAddCatalogApp={(item) => {
                                    workspace.addCatalogApp(item);
                                }}
                                onAddCustomUrlApp={(input) => {
                                    const res = workspace.addCustomUrlApp(input);
                                    if (res.ok) {
                                        setIsMobileCatalogOpen(false);
                                    }
                                    return res;
                                }}
                                onSelectWallpaper={(wp) => {
                                    workspace.setWallpaper(wp);
                                }}
                            />
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
};
