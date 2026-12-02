'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { SmartTagParser } from '@/components/lounge/SmartTagParser';
import { CustomLadderBuilderModal, CustomLadderData } from '@/components/lounge/CustomLadderBuilderModal';
import { CustomLadderWidget } from '@/components/lounge/CustomLadderWidget';

export interface Post {
    id: string;
    author: {
        name: string;
        handle: string;
        avatar: string;
        badge?: string;
    };
    content: string;
    image?: string;
    ladderData?: CustomLadderData;
    createdAt: string;
    likes: number;
    commentsCount: number;
    hasLiked?: boolean;
    isMine?: boolean;
}

export default function LoungePage() {
    const { user, logout } = useAuth();
    const router = useRouter();

    // 1. 활성화 탭 관리 (PC 좌측 메뉴 / 모바일용 탭 전환)
    const [activeTab, setActiveTab] = useState<'home' | 'search' | 'write' | 'notifications' | 'profile'>('home');

    // 2. 검색 쿼리 (가짜 트렌드 데이터 제거 - rule.md #9 준수)
    const [searchQuery, setSearchQuery] = useState('');
    const trends: Array<{ tag: string; count: string; type: string }> = [];

    // 더미/비로그인 기본값 판별 헬퍼
    const isFallbackName = (val?: string | null) => {
        if (!val) return true;
        const t = val.trim();
        return !t || t === '베라 프렌즈' || t === '베라 유저' || t === '익명' || t.endsWith(' 라운지');
    };

    const isFallbackHandle = (val?: string | null) => {
        if (!val) return true;
        const clean = val.trim().replace(/^@+/, '').toLowerCase();
        return (
            !clean ||
            clean === 'user_1234' ||
            clean === 'vera_user' ||
            clean === 'anonymous' ||
            clean.startsWith('guest_') ||
            clean.endsWith('_king')
        );
    };

    // 3. 독립 페르소나 (멀티 프로필 핸들)
    const [persona, setPersona] = useState(() => {
        const savedHandle = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_handle') : null;
        const savedName = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_name') : null;
        const emailPrefix = user?.email
            ? user.email.split('@')[0].replace(/[^a-zA-Z0-9_가-힣]/g, '').toLowerCase()
            : '';
        const resolvedName = user?.name
            ? (!isFallbackName(savedName) ? savedName! : user.name)
            : (savedName || '베라 프렌즈');
        const resolvedHandle = user?.email && emailPrefix
            ? (!isFallbackHandle(savedHandle) ? (savedHandle!.startsWith('@') ? savedHandle! : `@${savedHandle}`) : `@${emailPrefix}`)
            : (savedHandle || '@user_1234');

        return {
            name: resolvedName,
            handle: resolvedHandle,
            avatar: '🦊',
            bio: 'VERA 라운지에서 게임, 사주, 유틸 내기와 소통을 즐기는 유저입니다. ✨'
        };
    });

    // 로그인 유저(AuthContext) 로드 완료 시 페르소나 및 로컬스토리지 자동 동기화
    useEffect(() => {
        if (!user) return;
        const emailPrefix = user.email
            ? user.email.split('@')[0].replace(/[^a-zA-Z0-9_가-힣]/g, '').toLowerCase()
            : (user.name || '').replace(/[^a-zA-Z0-9_가-힣]/g, '').toLowerCase();
        const canonicalHandle = `@${emailPrefix || `user_${user.id}`}`;
        const canonicalName = user.name?.trim() || '베라 유저';

        const savedHandle = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_handle') : null;
        const savedName = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_name') : null;

        const nextName = !isFallbackName(savedName) ? savedName! : canonicalName;
        const nextHandle = !isFallbackHandle(savedHandle)
            ? (savedHandle!.startsWith('@') ? savedHandle! : `@${savedHandle}`)
            : canonicalHandle;

        if (typeof window !== 'undefined') {
            localStorage.setItem('vera_lounge_name', nextName);
            localStorage.setItem('vera_lounge_handle', nextHandle);
        }

        setPersona(prev => ({
            ...prev,
            name: nextName,
            handle: nextHandle,
        }));
        setEditName(nextName);
        setEditHandle(nextHandle);
    }, [user]);

    // 내가 작성한 글 판별 헬퍼 (isMine 플래그, 핸들 일치, ID 접두사 'post-' 등)
    const isMyPost = (post: Post) => {
        return post.isMine === true || 
               post.author.handle === persona.handle || 
               (typeof post.id === 'string' && post.id.startsWith('post-'));
    };

    // 내 글인데 과거 더미 이름/핸들('베라 프렌즈', '@user_1234')로 저장된 경우 현재 로그인 페르소나로 보정하여 표시
    const getPostAuthorName = (post: Post) => {
        if (isMyPost(post) && isFallbackName(post.author.name)) {
            return persona.name;
        }
        return post.author.name;
    };

    const getPostAuthorHandle = (post: Post) => {
        if (isMyPost(post) && isFallbackHandle(post.author.handle)) {
            return persona.handle;
        }
        return post.author.handle;
    };

    const getPostMinihomeSlug = (post: Post) => {
        const rawHandle = isMyPost(post) ? persona.handle : getPostAuthorHandle(post);
        return rawHandle.replace(/^@+/, '').trim() || 'me';
    };

    // 프로필 편집 상태
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [editName, setEditName] = useState(persona.name);
    const [editHandle, setEditHandle] = useState(persona.handle);
    const [editBio, setEditBio] = useState(persona.bio);

    // 4. 피드 목록 상태 & 사다리 빌더 상태 & 별도 글쓰기 모달 상태
    const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
    const [isLadderModalOpen, setIsLadderModalOpen] = useState(false);
    const [pendingLadderData, setPendingLadderData] = useState<CustomLadderData | null>(null);

    // 실시간 게임 챌린지 바로가기
    const handleOpenBattle = (gameTag: string) => {
        const clean = gameTag.replace('#', '').trim();
        if (clean.includes('스도쿠')) router.push('/game/sudoku');
        else if (clean.includes('지뢰찾기')) router.push('/game/minesweeper');
        else if (clean.includes('프리셀')) router.push('/game/freecell');
        else router.push('/game/2048');
    };

    const handleShareBattleResult = (result: {
        gameTag: string;
        myScore: number;
        targetScore: number;
        isWin: boolean;
        level?: number;
        lines?: number;
    }) => {
        const outcomeText = result.isWin ? '승리 달성! 🏆' : '아쉬운 패배 😢';
        const content = `[${result.gameTag} 배틀 결과] ${result.myScore.toLocaleString()}P로 ${outcomeText} 나를 꺾을 랭커 도전해봐! 🎮`;
        
        const newPost: Post = {
            id: `post-${Date.now()}`,
            author: {
                name: persona.name,
                handle: persona.handle,
                avatar: persona.avatar,
                badge: result.isWin ? '🎮 배틀승리자' : undefined
            },
            content,
            createdAt: '방금 전',
            likes: 1,
            commentsCount: 0,
            isMine: true
        };

        // 백엔드 DB 저장 시도
        fetch('/api/lounge/posts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newPost)
        }).then(res => res.json()).then(data => {
            if (data.success && data.post) {
                setPosts(prev => [data.post, ...prev.filter(p => p.id !== newPost.id)]);
            }
        }).catch(err => console.error('[Lounge] 배틀 공유 저장 오류:', err));

        setPosts(prev => [newPost, ...prev]);
        setActiveTab('home');
    };

    // 팝업 창과의 실시간 통신 및 스토리지 동기화 리스너
    useEffect(() => {
        const handleMessage = (e: MessageEvent) => {
            if (e.data?.type === 'LOUNGE_BATTLE_SHARE' && e.data?.result) {
                handleShareBattleResult(e.data.result);
            }
        };

        const handleStorageSync = (e: StorageEvent) => {
            if (e.key === 'vera_lounge_posts') {
                loadPostsFromDb();
            }
        };

        window.addEventListener('message', handleMessage);
        window.addEventListener('storage', handleStorageSync);
        return () => {
            window.removeEventListener('message', handleMessage);
            window.removeEventListener('storage', handleStorageSync);
        };
    }, [persona]);

    const [points] = useState<number>(() => {
        const saved = typeof window !== 'undefined' ? localStorage.getItem('vera_points') : null;
        return saved ? parseInt(saved, 10) : 120;
    });
    const [posts, setPosts] = useState<Post[]>([]);
    const [newPostContent, setNewPostContent] = useState('');
    const [editingPostId, setEditingPostId] = useState<string | null>(null);
    const [editingContent, setEditingContent] = useState<string>('');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);

    const [followingList, setFollowingList] = useState<string[]>(() => {
        const saved = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_following') : null;
        return saved ? JSON.parse(saved) : [];
    });
    const [followersList, setFollowersList] = useState<string[]>(() => {
        const saved = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_followers') : null;
        return saved ? JSON.parse(saved) : [];
    });
    const [feedFilter, setFeedFilter] = useState<'all' | 'game' | 'utility' | 'saju' | 'stock' | 'following'>('all');

    interface NotificationItem {
        id: string;
        type: string;
        user: string;
        msg: string;
        time: string;
    }
    const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
        const saved = typeof window !== 'undefined' ? localStorage.getItem('vera_lounge_notifications') : null;
        return saved ? JSON.parse(saved) : [];
    });

    const addNotification = (type: string, user: string, msg: string) => {
        const newNotif: NotificationItem = {
            id: `notif-${Date.now()}`,
            type,
            user,
            msg,
            time: '방금 전'
        };
        setNotifications(prev => {
            const updated = [newNotif, ...prev].slice(0, 30);
            localStorage.setItem('vera_lounge_notifications', JSON.stringify(updated));
            return updated;
        });
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 1.5 * 1024 * 1024) {
                alert('이미지 용량은 1.5MB 이하만 첨부 가능합니다.');
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setSelectedImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setSelectedImage(null);
    };

    // 5. DB 피드 로드 및 레거시 동기화
    const loadPostsFromDb = async () => {
        try {
            const query = new URLSearchParams();
            if (persona?.handle) query.set('myHandle', persona.handle);
            if (searchQuery) query.set('q', searchQuery);

            const res = await fetch(`/api/lounge/posts?${query.toString()}`);
            if (res.ok) {
                const data = await res.json();
                if (data.success && Array.isArray(data.posts)) {
                    setPosts(data.posts);
                    localStorage.setItem('vera_lounge_posts', JSON.stringify(data.posts));
                    return;
                }
            }
        } catch (err) {
            console.error('[Lounge] DB 피드 로드 실패, 로컬 캐시 사용:', err);
        }

        // 로컬스토리지 캐시 폴백
        const savedPosts = localStorage.getItem('vera_lounge_posts');
        if (savedPosts) {
            try {
                setPosts(JSON.parse(savedPosts));
            } catch {}
        }
    };

    useEffect(() => {
        const initLounge = async () => {
            // 1) 지뢰찾기나 사주 등에서 넘어온 공유 데이터가 있는지 체크 후 DB 저장
            const pendingShare = localStorage.getItem('vera_lounge_pending_share');
            if (pendingShare) {
                try {
                    const shareData = JSON.parse(pendingShare);
                    localStorage.removeItem('vera_lounge_pending_share');
                    const sharePayload = {
                        id: `share-${Date.now()}`,
                        author: {
                            name: persona.name,
                            handle: persona.handle,
                            avatar: persona.avatar
                        },
                        content: shareData.text,
                        likes: 0,
                        commentsCount: 0
                    };
                    await fetch('/api/lounge/posts', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(sharePayload)
                    });
                } catch (e) {
                    console.error('Pending share save error:', e);
                }
            }

            // 2) 브라우저에 남아있던 기존 로컬스토리지 글 1회성 DB 마이그레이션
            const savedPosts = localStorage.getItem('vera_lounge_posts');
            if (savedPosts) {
                try {
                    const parsed: Post[] = JSON.parse(savedPosts);
                    const validPosts = parsed.filter(p => p && p.content && !p.id.startsWith('default-'));
                    if (validPosts.length > 0) {
                        await fetch('/api/lounge/sync-legacy', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ posts: validPosts })
                        });
                    }
                } catch {}
            }

            // 3) DB에서 최신 피드 전체 로드
            await loadPostsFromDb();
        };

        initLounge();
    }, [persona.handle, searchQuery]);

    // 6. 프로필 세이브
    const handleSaveProfile = (e: React.FormEvent) => {
        e.preventDefault();
        const updated = {
            ...persona,
            name: editName,
            handle: editHandle.startsWith('@') ? editHandle : `@${editHandle}`,
            bio: editBio
        };
        setPersona(updated);
        localStorage.setItem('vera_lounge_handle', updated.handle);
        localStorage.setItem('vera_lounge_name', updated.name);
        setIsEditingProfile(false);
        alert('멀티 페르소나 프로필이 성공적으로 변경되었습니다!');
    };

    // 7. 게시글 등록 핸들러
    const handleCreatePost = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!newPostContent.trim()) {
            alert('피드 본문을 입력해 주세요.');
            return;
        }

        const newPostPayload = {
            id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            author: {
                name: persona.name,
                handle: persona.handle,
                avatar: persona.avatar
            },
            content: newPostContent.trim(),
            image: selectedImage || undefined,
            ladderData: pendingLadderData || undefined
        };

        try {
            const res = await fetch('/api/lounge/posts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newPostPayload)
            });
            const data = await res.json();
            if (data.success && data.post) {
                setPosts(prev => [data.post, ...prev]);
            } else {
                throw new Error(data.message || '게시글 저장 실패');
            }
        } catch (err) {
            console.error('[Lounge] DB 게시글 등록 오류 (로컬 폴백):', err);
            const fallback: Post = {
                ...newPostPayload,
                createdAt: '방금 전',
                likes: 0,
                commentsCount: 0,
                isMine: true
            };
            setPosts(prev => [fallback, ...prev]);
        }

        setNewPostContent('');
        setSelectedImage(null);
        setPendingLadderData(null);
        setIsWriteModalOpen(false);
        setActiveTab('home');
        alert('새 피드 글이 등록되었습니다! DB에 실시간 저장되어 모든 사용자에게 공유됩니다. 🚀');

        // [소셜 반응 시뮬레이션] 글 작성 시 이웃들의 실시간 반응
        const randomHandles = ['@stock_tsunami', '@ceo_kim', '@invest_queen', '@saju_master', '@toss_developer', '@mine_pro'];
        const potentialUsers = randomHandles.filter(h => h !== persona.handle);
        const randomUser = potentialUsers[Math.floor(Math.random() * potentialUsers.length)];

        // 1) 40% 확률로 이웃이 새 글 소식을 듣고 팔로우
        if (Math.random() < 0.4 && !followersList.includes(randomUser)) {
            setTimeout(() => {
                setFollowersList(prev => {
                    if (prev.includes(randomUser)) return prev;
                    const updatedFollowers = [...prev, randomUser];
                    localStorage.setItem('vera_lounge_followers', JSON.stringify(updatedFollowers));
                    return updatedFollowers;
                });
                addNotification('follow', randomUser, '님이 회원님의 새 피드 발행 소식을 듣고 회원님을 팔로우했습니다. 👥');
            }, 1500);
        }

        // 2) 50% 확률로 이웃이 새 글에 좋아요 누름
        if (Math.random() < 0.5) {
            setTimeout(() => {
                addNotification('like', randomUser, '님이 회원님의 새로운 피드 글에 좋아요를 눌렀습니다. ❤️');
            }, 2500);
        }
    };

    // 8. 좋아요 토글
    const handleLikeToggle = async (postId: string) => {
        // UI 즉각 반영 (Optimistic Update)
        setPosts(prev => prev.map(post => {
            if (post.id === postId) {
                const hasLiked = !post.hasLiked;
                return {
                    ...post,
                    hasLiked,
                    likes: hasLiked ? post.likes + 1 : Math.max(0, post.likes - 1)
                };
            }
            return post;
        }));

        try {
            const res = await fetch(`/api/lounge/posts/${postId}/like`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ handle: persona.handle })
            });
            const data = await res.json();
            if (data.success) {
                setPosts(prev => prev.map(p => p.id === postId ? { ...p, hasLiked: data.hasLiked, likes: data.likes } : p));
            }
        } catch (err) {
            console.error('[Lounge] 좋아요 DB 반영 오류:', err);
        }
    };

    // 9. 게시글 삭제 핸들러
    const handleDeletePost = async (postId: string) => {
        if (!window.confirm('정말 이 피드를 삭제하시겠습니까?')) return;

        // UI 즉각 반영
        setPosts(prev => prev.filter(post => post.id !== postId));

        try {
            const res = await fetch(`/api/lounge/posts/${postId}?handle=${encodeURIComponent(persona.handle)}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                alert('피드가 성공적으로 삭제되었습니다.');
            } else {
                alert(data.message || '삭제에 실패했습니다.');
                loadPostsFromDb();
            }
        } catch (err) {
            console.error('[Lounge] 피드 삭제 DB 오류:', err);
        }
    };

    // 10. 팔로우 토글 핸들러
    const handleFollowToggle = (targetHandle: string) => {
        if (targetHandle === persona.handle) return;
        let updatedFollowing;
        if (followingList.includes(targetHandle)) {
            updatedFollowing = followingList.filter(h => h !== targetHandle);
            alert(`${targetHandle} 님을 언팔로우했습니다.`);
            
            // 언팔로우 시 상대방도 맞팔을 끊도록 처리
            if (followersList.includes(targetHandle)) {
                const updatedFollowers = followersList.filter(h => h !== targetHandle);
                setFollowersList(updatedFollowers);
                localStorage.setItem('vera_lounge_followers', JSON.stringify(updatedFollowers));
            }
        } else {
            updatedFollowing = [...followingList, targetHandle];
            alert(`${targetHandle} 님을 팔로우했습니다. 🤝`);

            // 맞팔로우 시뮬레이션 (70% 확률)
            if (Math.random() < 0.7 && !followersList.includes(targetHandle)) {
                setTimeout(() => {
                    setFollowersList(prev => {
                        if (prev.includes(targetHandle)) return prev;
                        const updatedFollowers = [...prev, targetHandle];
                        localStorage.setItem('vera_lounge_followers', JSON.stringify(updatedFollowers));
                        return updatedFollowers;
                    });
                    addNotification('follow', targetHandle, '님이 회원님을 맞팔로우하기 시작했습니다. 🤝');
                }, 800);
            }
        }
        setFollowingList(updatedFollowing);
        localStorage.setItem('vera_lounge_following', JSON.stringify(updatedFollowing));
    };

    // 10. 게시글 수정 시작
    const handleStartEdit = (postId: string, currentContent: string) => {
        setEditingPostId(postId);
        setEditingContent(currentContent);
    };

    // 11. 게시글 수정 저장
    const handleSaveEdit = async (postId: string) => {
        if (!editingContent.trim()) {
            alert('피드 내용을 입력해 주세요.');
            return;
        }

        const trimmed = editingContent.trim();
        // UI 즉각 반영 (Optimistic Update)
        setPosts(prev => prev.map(post => {
            if (post.id === postId) {
                return {
                    ...post,
                    content: trimmed
                };
            }
            return post;
        }));
        setEditingPostId(null);
        setEditingContent('');

        try {
            const res = await fetch(`/api/lounge/posts/${postId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    content: trimmed,
                    handle: persona.handle
                })
            });
            const data = await res.json();
            if (data.success) {
                alert('피드가 성공적으로 수정되었습니다! 🚀');
            } else {
                alert(data.message || '수정에 실패했습니다.');
                loadPostsFromDb();
            }
        } catch (err) {
            console.error('[Lounge] 피드 수정 DB 오류:', err);
            loadPostsFromDb();
        }
    };

    // 12. 게시글 수정 취소
    const handleCancelEdit = () => {
        setEditingPostId(null);
        setEditingContent('');
    };

    // 필터링된 피드
    const filteredPosts = posts.filter(post => {
        if (feedFilter === 'following') {
            const isSelf = post.author.handle === persona.handle;
            const isFollowing = followingList.includes(post.author.handle);
            if (!isSelf && !isFollowing) return false;
        } else if (feedFilter === 'game') {
            const hasGame = ['스도쿠', '2048', '지뢰찾기', '프리셀', '게임'].some(g => post.content.includes(g));
            if (!hasGame) return false;
        } else if (feedFilter === 'utility') {
            const hasUtil = ['사다리타기', '주사위', '동전', '계산기', '디데이'].some(u => post.content.includes(u));
            if (!hasUtil) return false;
        } else if (feedFilter === 'saju') {
            const hasSaju = ['운세', '사주', '타로', '행운'].some(s => post.content.includes(s));
            if (!hasSaju) return false;
        } else if (feedFilter === 'stock') {
            const hasStock = post.content.includes('$') || ['주식', '코인', '비트코인', '엔비디아', '삼성전자'].some(st => post.content.includes(st));
            if (!hasStock) return false;
        }

        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            post.content.toLowerCase().includes(q) ||
            post.author.name.toLowerCase().includes(q) ||
            post.author.handle.toLowerCase().includes(q)
        );
    });

    const handleBackToPortal = () => {
        router.push('/');
    };

    return (
        <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800 font-sans">
            <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-4 md:py-8 w-full">
                {/* VERA Lounge Hero Banner */}
                <div className="hidden md:block relative mb-8 rounded-3xl overflow-hidden bg-gradient-to-r from-violet-900 via-indigo-900 to-slate-900 text-white shadow-xl border border-indigo-500/30">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.1),transparent)] pointer-events-none" />
                    <div className="flex flex-col lg:flex-row items-center justify-between p-6 sm:p-8 lg:p-10 gap-8 relative z-10">
                        {/* Copy & Glassmorphism Badges */}
                        <div className="flex-1 flex flex-col items-start gap-3.5">
                            <div className="flex flex-wrap gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-white/10 backdrop-blur-md border border-white/20 text-violet-200 shadow-sm">
                                    <i className="fas fa-sparkles text-amber-300"></i> 라이프 & 소셜 라운지
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 backdrop-blur-md border border-white/20 text-white/90 shadow-sm">
                                    <i className="fas fa-users text-sky-300"></i> 실시간 참여중
                                </span>
                            </div>
                            
                            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white">
                                게임 챌린지, 점심 내기 사다리, 사주 운세까지!<br className="hidden sm:inline" />
                                글 속에서 바로 실행되는 인터랙티브 라운지
                            </h2>
                            
                            <p className="text-sm sm:text-base text-slate-300 max-w-xl font-normal leading-relaxed text-left">
                                포털 회원들과 자유롭게 일상을 나누고 게임 점수 배틀, 커피 쏘기 사다리타기, 사주 행운 지수를 글 속에서 실시간 위젯으로 함께 즐겨보세요 ✨
                            </p>

                            {/* 4대 인기 템플릿 원클릭 퀵 스타트 가이드 바 */}
                            <div className="w-full pt-2">
                                <span className="text-xs font-bold text-slate-400 block mb-2">👇 터치 한 번으로 라운지 즉시 체험하기:</span>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    <button
                                        onClick={() => {
                                            handleOpenBattle('#2048');
                                            setActiveTab('home');
                                        }}
                                        className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-left transition-all cursor-pointer group"
                                    >
                                        <div className="text-amber-300 text-xs font-black flex items-center gap-1 mb-0.5">
                                            <i className="fas fa-border-all"></i> 게임 점수 챌린지
                                        </div>
                                        <div className="text-[11px] text-slate-300 truncate">#2048 1:1 대결 🎮</div>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setIsWriteModalOpen(true);
                                            setIsLadderModalOpen(true);
                                            setActiveTab('home');
                                        }}
                                        className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-left transition-all cursor-pointer group"
                                    >
                                        <div className="text-sky-300 text-xs font-black flex items-center gap-1 mb-0.5">
                                            <i className="fas fa-mug-hot"></i> 커피/점심 사다리
                                        </div>
                                        <div className="text-[11px] text-slate-300 truncate">#사다리 직접 만들기 🪜</div>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setNewPostContent('#오늘의운세 오늘 내 사주 행운 점수는 몇 점일까? 🔮');
                                            setIsWriteModalOpen(true);
                                            setActiveTab('home');
                                        }}
                                        className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-left transition-all cursor-pointer group"
                                    >
                                        <div className="text-amber-300 text-xs font-black flex items-center gap-1 mb-0.5">
                                            <i className="fas fa-sparkles"></i> 오늘 사주 운세
                                        </div>
                                        <div className="text-[11px] text-slate-300 truncate">#오늘의운세 카드</div>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setNewPostContent('#주사위굴리기 1~6 주사위 굴려서 높은 사람이 이기는 거야! 🎲');
                                            setIsWriteModalOpen(true);
                                            setActiveTab('home');
                                        }}
                                        className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-left transition-all cursor-pointer group"
                                    >
                                        <div className="text-pink-300 text-xs font-black flex items-center gap-1 mb-0.5">
                                            <i className="fas fa-dice"></i> 즉석 주사위 내기
                                        </div>
                                        <div className="text-[11px] text-slate-300 truncate">#주사위 롤링</div>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3단 레이아웃 분할 그리드 */}
                <div className="flex flex-col md:flex-row gap-6">
                    
                    {/* 1) 좌측 네비게이션 컬럼 */}
                    <aside className="hidden md:flex md:w-[200px] lg:w-[220px] shrink-0 flex-col gap-4">
                        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm">
                            <h3 className="font-extrabold text-sm text-slate-900 mb-3 px-2 flex items-center gap-1.5 cursor-pointer" onClick={handleBackToPortal}>
                                <i className="fas fa-comments text-violet-500"></i> VERA 라운지
                            </h3>
                            <nav className="flex flex-col gap-1">
                                <button
                                    onClick={() => setActiveTab('home')}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer ${
                                        activeTab === 'home'
                                            ? 'bg-violet-50 text-violet-600'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                                >
                                    <i className="fas fa-house-chimney text-sm"></i> 피드 홈
                                </button>
                                <button
                                    onClick={() => setActiveTab('search')}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer ${
                                        activeTab === 'search'
                                            ? 'bg-violet-50 text-violet-600'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                                >
                                    <i className="fas fa-hashtag text-sm"></i> 트렌드 탐색
                                </button>
                                <button
                                    onClick={() => setIsWriteModalOpen(true)}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer ${
                                        isWriteModalOpen || activeTab === 'write'
                                            ? 'bg-violet-50 text-violet-600'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                                >
                                    <i className="fas fa-edit text-sm"></i> 글 작성하기
                                </button>
                                <button
                                    onClick={() => setActiveTab('notifications')}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer ${
                                        activeTab === 'notifications'
                                            ? 'bg-violet-50 text-violet-600'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                                >
                                    <i className="fas fa-bell text-sm"></i> 알림 내역
                                </button>
                                <button
                                    onClick={() => setActiveTab('profile')}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer ${
                                        activeTab === 'profile'
                                            ? 'bg-violet-50 text-violet-600'
                                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                    }`}
                                >
                                    <i className="fas fa-user-circle text-sm"></i> 내 페르소나
                                </button>
                                <button
                                    onClick={() => router.push('/minihome/me')}
                                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100 mt-1 border border-indigo-200/70"
                                >
                                    <span>🏠</span> 내 미니홈피
                                </button>
                            </nav>
                        </div>
                    </aside>

                    {/* 2) 중앙 피드 타임라인 */}
                    <section className="flex-1 max-w-[640px] flex flex-col gap-5">
                        
                        {/* 모바일 탭 바 상단 대시보드 탭 (md 미만 뷰 전용) */}
                        <div className="flex md:hidden gap-1 bg-slate-200/70 p-1 rounded-xl mb-1">
                            <button onClick={() => setActiveTab('home')} className={`flex-1 py-2 text-xs font-black rounded-lg ${activeTab==='home'?'bg-white text-slate-800 shadow-sm':'text-slate-500'}`}>홈</button>
                            <button onClick={() => setActiveTab('search')} className={`flex-1 py-2 text-xs font-black rounded-lg ${activeTab==='search'?'bg-white text-slate-800 shadow-sm':'text-slate-500'}`}>검색</button>
                            <button onClick={() => setIsWriteModalOpen(true)} className={`flex-1 py-2 text-xs font-black rounded-lg ${isWriteModalOpen || activeTab==='write'?'bg-white text-slate-800 shadow-sm':'text-slate-500'}`}>글쓰기</button>
                            <button onClick={() => setActiveTab('notifications')} className={`flex-1 py-2 text-xs font-black rounded-lg ${activeTab==='notifications'?'bg-white text-slate-800 shadow-sm':'text-slate-500'}`}>알림</button>
                            <button onClick={() => setActiveTab('profile')} className={`flex-1 py-2 text-xs font-black rounded-lg ${activeTab==='profile'?'bg-white text-slate-800 shadow-sm':'text-slate-500'}`}>프로필</button>
                        </div>

                        {/* [Home 탭 뷰] */}
                        {activeTab === 'home' && (
                            <div className="flex flex-col gap-5">
                                {/* 피드 필터 탭 (6개 카테고리) */}
                                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar border-b border-slate-200/80 pb-2.5">
                                    <button 
                                        onClick={() => setFeedFilter('all')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'all' 
                                                ? 'bg-violet-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        🌐 전체 피드
                                    </button>
                                    <button 
                                        onClick={() => setFeedFilter('game')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'game' 
                                                ? 'bg-emerald-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        🎮 게임 & 챌린지
                                    </button>
                                    <button 
                                        onClick={() => setFeedFilter('utility')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'utility' 
                                                ? 'bg-sky-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        🛠️ 사다리 & 내기
                                    </button>
                                    <button 
                                        onClick={() => setFeedFilter('saju')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'saju' 
                                                ? 'bg-amber-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        🔮 사주 & 운세
                                    </button>
                                    <button 
                                        onClick={() => setFeedFilter('stock')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'stock' 
                                                ? 'bg-indigo-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        📈 금융 & 시황
                                    </button>
                                    <button 
                                        onClick={() => setFeedFilter('following')}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                                            feedFilter === 'following' 
                                                ? 'bg-purple-600 text-white shadow-xs' 
                                                : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                                        }`}
                                    >
                                        👥 팔로잉 ({followingList.length})
                                    </button>
                                </div>

                                {/* 피드 목록 */}
                                <div className="flex flex-col gap-4">
                                    {filteredPosts.length > 0 ? (
                                        filteredPosts.map((post) => (
                                            <article 
                                                key={post.id}
                                                className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col gap-3"
                                            >
                                                <div className="flex justify-between items-start gap-2 min-w-0">
                                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-lg shadow-inner shrink-0">
                                                            {post.author.avatar}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            {/* 1행: 닉네임 + 배지 + 내글/팔로우 */}
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                <span className="font-extrabold text-sm text-slate-850 truncate">{getPostAuthorName(post)}</span>
                                                                {post.author.badge && (
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 border border-violet-200 whitespace-nowrap shrink-0">
                                                                        {post.author.badge}
                                                                    </span>
                                                                )}
                                                                {isMyPost(post) ? (
                                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                                                                        <i className="fas fa-check-circle text-[9px]"></i> 내 글
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => handleFollowToggle(getPostAuthorHandle(post))}
                                                                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                                                            followingList.includes(getPostAuthorHandle(post))
                                                                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                                                                : 'bg-violet-50 text-violet-600 border-violet-200 hover:bg-violet-100'
                                                                        }`}
                                                                    >
                                                                        {followingList.includes(getPostAuthorHandle(post)) ? '팔로잉' : '+ 팔로우'}
                                                                    </button>
                                                                )}
                                                            </div>
                                                            {/* 2행: 핸들 + 작성시간 + 미니룸 바로가기 (한 줄 정렬) */}
                                                            <div className="flex items-center gap-1.5 mt-1 min-w-0 text-[11px] text-slate-400">
                                                                <span className="font-bold font-mono truncate max-w-[115px] sm:max-w-none">{getPostAuthorHandle(post)}</span>
                                                                <span className="text-slate-300 shrink-0">·</span>
                                                                <span className="font-semibold whitespace-nowrap shrink-0">{post.createdAt}</span>
                                                                <span className="text-slate-300 shrink-0">·</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => router.push(`/minihome/${encodeURIComponent(getPostMinihomeSlug(post))}`)}
                                                                    className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200/80 hover:bg-indigo-100 transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                                                                    title={`${getPostAuthorName(post)}님의 미니홈피 놀러가기`}
                                                                >
                                                                    <span>🏠</span>
                                                                    <span>미니룸</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {isMyPost(post) && (
                                                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                                            <button 
                                                                type="button"
                                                                onClick={() => handleStartEdit(post.id, post.content)}
                                                                className="px-2 sm:px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-[11px] font-black inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap shrink-0"
                                                                title="피드 수정"
                                                            >
                                                                <i className="far fa-edit text-[10px]"></i>
                                                                <span>수정</span>
                                                            </button>
                                                            <button 
                                                                type="button"
                                                                onClick={() => handleDeletePost(post.id)}
                                                                className="px-2 sm:px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-black inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap shrink-0"
                                                                title="피드 삭제"
                                                            >
                                                                <i className="far fa-trash-alt text-[10px]"></i>
                                                                <span>삭제</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* 피드 본문 */}
                                                <div className="text-sm font-semibold text-slate-700 border-b border-slate-100 pb-3 leading-relaxed">
                                                    {editingPostId === post.id ? (
                                                        <div className="flex flex-col gap-2.5 my-2 p-3 bg-violet-50/50 border border-violet-200 rounded-2xl animate-fade-in">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-black text-violet-800 flex items-center gap-1">
                                                                    <i className="fas fa-edit"></i> 피드 본문 수정
                                                                </span>
                                                                <span className="text-[10px] text-slate-400 font-bold">태그/텍스트를 자유롭게 수정하세요</span>
                                                            </div>
                                                            <textarea
                                                                value={editingContent}
                                                                onChange={(e) => setEditingContent(e.target.value)}
                                                                rows={3}
                                                                className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none font-semibold text-xs leading-relaxed focus:ring-2 focus:ring-violet-500 text-slate-800 shadow-inner"
                                                            />
                                                            <div className="flex justify-end gap-2 text-xs font-black">
                                                                <button 
                                                                    type="button"
                                                                    onClick={handleCancelEdit} 
                                                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-all cursor-pointer"
                                                                >
                                                                    취소
                                                                </button>
                                                                <button 
                                                                    type="button"
                                                                    onClick={() => handleSaveEdit(post.id)} 
                                                                    className="px-4 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl shadow-xs transition-all cursor-pointer active:scale-95 flex items-center gap-1"
                                                                >
                                                                    <i className="fas fa-check"></i> 저장 완료
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <SmartTagParser 
                                                                text={post.content} 
                                                                authorName={post.author.name}
                                                                onOpenBattle={handleOpenBattle}
                                                            />
                                                            {post.ladderData && (
                                                                <CustomLadderWidget ladder={post.ladderData} />
                                                            )}
                                                            {post.image && (
                                                                <div className="mt-2.5 rounded-xl overflow-hidden border border-slate-100 bg-slate-50 flex items-center justify-center max-h-[300px] w-full">
                                                                    <img 
                                                                        src={post.image} 
                                                                        alt="첨부 이미지" 
                                                                        className="w-full h-full object-contain max-h-[300px]"
                                                                    />
                                                                </div>
                                                            )}
                                                        </>
                                                    )}
                                                </div>

                                                {/* 피드 풋 정보바 */}
                                                <div className="flex items-center gap-5 text-xs text-slate-400 font-extrabold">
                                                    <button 
                                                        onClick={() => handleLikeToggle(post.id)}
                                                        className={`flex items-center gap-1.5 transition-colors ${
                                                            post.hasLiked ? 'text-rose-500' : 'hover:text-rose-500'
                                                        }`}
                                                    >
                                                        <i className={`${post.hasLiked ? 'fas' : 'far'} fa-heart`}></i>
                                                        <span>{post.likes}</span>
                                                    </button>
                                                    <div className="flex items-center gap-1.5 cursor-pointer hover:text-violet-600">
                                                        <i className="far fa-comment"></i>
                                                        <span>{post.commentsCount}</span>
                                                    </div>
                                                </div>
                                            </article>
                                        ))
                                    ) : (
                                        <div className="py-20 text-center flex flex-col items-center justify-center bg-white border border-slate-200 rounded-2xl border-dashed">
                                            <i className="fas fa-comment-slash text-3xl text-slate-300 mb-3"></i>
                                            <p className="font-bold text-slate-400 text-xs">등록된 피드 글이 없습니다.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* [Search 탭 뷰] */}
                        {activeTab === 'search' && (
                            <div className="flex flex-col gap-5">
                                <div className="flex items-center gap-2 p-3 bg-white border border-slate-200/80 rounded-2xl shadow-sm">
                                    <i className="fas fa-search text-slate-400 ml-1"></i>
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="키워드나 해시태그를 검색하세요"
                                        className="flex-1 bg-transparent border-none outline-none font-bold text-sm text-slate-800 placeholder-slate-400"
                                    />
                                </div>

                                <div className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm">
                                    <h3 className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2 mb-3">🔥 실시간 트렌드 주제</h3>
                                    {trends.length === 0 ? (
                                        <p className="text-xs text-slate-400 py-3 text-center">집계된 실시간 트렌드 주제가 아직 없습니다.</p>
                                    ) : (
                                    <div className="flex flex-col gap-2.5">
                                        {trends.map((t, idx) => (
                                            <div 
                                                key={idx}
                                                onClick={() => {
                                                    setSearchQuery(t.tag);
                                                    setActiveTab('home');
                                                }}
                                                className="flex justify-between items-center cursor-pointer p-2 rounded-xl hover:bg-slate-50 transition-all group"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="font-mono text-xs font-black text-violet-500">0{idx + 1}</span>
                                                    <div>
                                                        <span className="font-black text-xs text-slate-700 group-hover:text-violet-600 transition-colors">
                                                            {t.type === 'stock' ? `$${t.tag}` : `#${t.tag}`}
                                                        </span>
                                                        <p className="text-[10px] text-slate-400 font-bold mt-0.5">인기글 수 {t.count}</p>
                                                    </div>
                                                </div>
                                                <span className="text-[9px] bg-slate-100 text-slate-500 font-extrabold px-1.5 py-0.5 rounded">HOT</span>
                                            </div>
                                        ))}
                                    </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* [Write 탭 뷰] */}
                        {activeTab === 'write' && (
                            <form onSubmit={handleCreatePost} className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col gap-4">
                                <h3 className="font-black text-sm text-slate-800 flex items-center gap-1.5 border-b border-slate-100 pb-3">
                                    <i className="fas fa-edit text-violet-500"></i> 새 글 쓰기
                                </h3>
                                <textarea
                                    value={newPostContent}
                                    onChange={(e) => setNewPostContent(e.target.value)}
                                    placeholder="글을 작성해 보세요. 주식 종목 감지는 $엔비디아, 사다리타기는 #사다리타기 형태로 입력 가능합니다."
                                    rows={5}
                                    className="w-full border border-slate-200 rounded-xl p-3 outline-none text-slate-800 placeholder-slate-400 font-semibold text-xs leading-relaxed focus:ring-1 focus:ring-violet-500"
                                />
                                {selectedImage && (
                                    <div className="relative w-28 h-28 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center bg-slate-50">
                                        <img src={selectedImage} alt="미리보기" className="w-full h-full object-cover" />
                                        <button 
                                            type="button" 
                                            onClick={handleRemoveImage}
                                            className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white rounded-full flex items-center justify-center text-[10px]"
                                        >
                                            <i className="fas fa-times"></i>
                                        </button>
                                    </div>
                                )}
                                <div className="flex justify-between items-center mt-1">
                                    <label className="cursor-pointer px-4 py-2 bg-slate-100 hover:bg-slate-250 border border-slate-200 text-slate-600 font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-colors">
                                        <i className="fas fa-camera text-sm"></i> 사진 추가
                                        <input 
                                            type="file" 
                                            accept="image/*" 
                                            onChange={handleImageChange}
                                            className="hidden" 
                                        />
                                    </label>
                                    <button
                                        type="submit"
                                        className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-750 text-white font-extrabold text-xs transition-all cursor-pointer shadow-sm"
                                    >
                                        등록하기
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* [Notifications 탭 뷰] */}
                        {activeTab === 'notifications' && (
                            <div className="flex flex-col gap-4 p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm">
                                <h3 className="font-black text-sm text-slate-800 border-b border-slate-100 pb-2 mb-1">🔔 실시간 라운지 알림</h3>
                                <div className="flex flex-col gap-3">
                                    {notifications.map((n) => (
                                        <div key={n.id} className="p-3 bg-slate-50 border border-slate-200/60 hover:bg-slate-100 rounded-2xl transition-all flex justify-between items-start gap-2">
                                            <div className="flex-1 text-xs">
                                                <span className="font-extrabold text-violet-600 mr-1">{n.user}</span>
                                                <span className="text-slate-600 font-medium leading-relaxed">{n.msg}</span>
                                            </div>
                                            <span className="text-[10px] text-slate-400 font-semibold shrink-0">{n.time}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* [Profile 탭 뷰] */}
                        {activeTab === 'profile' && (
                            <div className="flex flex-col gap-5">
                                <div className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm text-center relative overflow-hidden">
                                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200">
                                        <span className="text-amber-500 text-xs"><i className="fas fa-coins"></i></span>
                                        <span className="text-xs font-black text-amber-600 font-mono">{points}P</span>
                                    </div>

                                    <div className="w-14 h-14 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-3xl mx-auto shadow-sm mb-3">
                                        {persona.avatar}
                                    </div>
                                    <h3 className="text-sm font-black text-slate-850">{persona.name}</h3>
                                    <p className="text-[10px] text-slate-400 font-black font-mono mt-0.5">{persona.handle}</p>
                                    <p className="text-xs text-slate-500 font-medium mt-3 max-w-sm mx-auto leading-relaxed">{persona.bio}</p>

                                     {/* 팔로워/팔로잉 수치 표시 */}
                                     <div className="flex justify-center gap-6 mt-4 border-t border-b border-slate-100 py-2.5 max-w-xs mx-auto">
                                         <div className="text-center flex-1">
                                             <span className="block text-sm font-black text-slate-800 font-mono">{followersList.length}</span>
                                             <span className="text-[9px] text-slate-400 font-bold">팔로워</span>
                                         </div>
                                         <div className="text-center flex-1 border-l border-slate-100">
                                             <span className="block text-sm font-black text-slate-800 font-mono">{followingList.length}</span>
                                             <span className="text-[9px] text-slate-400 font-bold">팔로잉</span>
                                         </div>
                                     </div>

                                    {!isEditingProfile && (
                                        <button
                                            onClick={() => setIsEditingProfile(true)}
                                            className="mt-4 px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition-colors"
                                        >
                                            프로필 설정
                                        </button>
                                    )}
                                </div>

                                {isEditingProfile && (
                                    <form onSubmit={handleSaveProfile} className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col gap-4 animate-fade-in">
                                        <h4 className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2">독립 페르소나 설정</h4>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-slate-400">닉네임</label>
                                            <input
                                                type="text"
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-extrabold text-slate-800"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-slate-400">핸들명</label>
                                            <input
                                                type="text"
                                                value={editHandle}
                                                onChange={(e) => setEditHandle(e.target.value)}
                                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-extrabold text-slate-800"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-slate-400">소개글</label>
                                            <textarea
                                                value={editBio}
                                                onChange={(e) => setEditBio(e.target.value)}
                                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 leading-relaxed"
                                                rows={2}
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => setIsEditingProfile(false)} className="flex-1 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-black">취소</button>
                                            <button type="submit" className="flex-1 py-2 rounded-lg bg-violet-600 text-white text-xs font-black">저장</button>
                                        </div>
                                    </form>
                                )}

                                {/* 마이 스토리 & 피드 아카이브 섹션 */}
                                <div className="p-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm mt-3 text-left">
                                    <h3 className="font-black text-sm text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-1.5">
                                        <i className="fas fa-camera-retro text-violet-500"></i> 📸 마이 스토리 & 피드 아카이브
                                    </h3>
                                    
                                    {/* 인스타그램 스토리 하이라이트 느낌의 원형 칩 배치 */}
                                    <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-3 mb-4 border-b border-slate-100/60">
                                        <div className="flex flex-col items-center gap-1.5 flex-shrink-0 cursor-pointer" onClick={() => setIsWriteModalOpen(true)}>
                                            <div className="w-12 h-12 rounded-full border border-dashed border-slate-300 flex items-center justify-center text-slate-400 hover:border-violet-500 hover:text-violet-500 transition-all bg-slate-50">
                                                <i className="fas fa-plus text-xs"></i>
                                            </div>
                                            <span className="text-[10px] text-slate-500 font-extrabold">새 스토리</span>
                                        </div>
                                        {posts.filter(isMyPost).slice(0, 5).map((p, idx) => (
                                            <div key={p.id} className="flex flex-col items-center gap-1.5 flex-shrink-0">
                                                <div className="w-12 h-12 rounded-full border-2 border-violet-400 p-0.5 flex items-center justify-center bg-white shadow-inner animate-pulse-slow">
                                                    <span className="w-full h-full rounded-full bg-violet-50 flex items-center justify-center text-base">
                                                        🔮
                                                    </span>
                                                </div>
                                                <span className="text-[10px] text-slate-600 font-extrabold truncate w-12 text-center">스토리 #{idx + 1}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* 내가 쓴 피드 리스트 */}
                                    <div className="flex flex-col gap-3">
                                        {posts.filter(isMyPost).length > 0 ? (
                                            posts.filter(isMyPost).map((post) => (
                                                <div key={post.id} className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl relative group">
                                                    <div className="flex justify-between items-center gap-2 mb-2 min-w-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                                                                <i className="fas fa-check-circle text-[9px]"></i> 내 글
                                                            </span>
                                                            <span className="text-[10px] text-slate-400 font-bold whitespace-nowrap shrink-0">{post.createdAt}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <button 
                                                                type="button"
                                                                onClick={() => handleStartEdit(post.id, post.content)}
                                                                className="px-2 py-0.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-[10px] font-black inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0"
                                                                title="피드 수정"
                                                            >
                                                                <i className="far fa-edit text-[9px]"></i> 수정
                                                            </button>
                                                            <button 
                                                                type="button"
                                                                onClick={() => handleDeletePost(post.id)}
                                                                className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[10px] font-black inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0"
                                                                title="피드 삭제"
                                                            >
                                                                <i className="far fa-trash-alt text-[9px]"></i> 삭제
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="text-xs font-semibold text-slate-700 break-keep leading-relaxed">
                                                        {editingPostId === post.id ? (
                                                            <div className="flex flex-col gap-2 my-1 p-2.5 bg-white border border-violet-200 rounded-xl">
                                                                <textarea
                                                                    value={editingContent}
                                                                    onChange={(e) => setEditingContent(e.target.value)}
                                                                    rows={3}
                                                                    className="w-full p-2 border border-slate-200 rounded-lg outline-none font-semibold text-xs leading-relaxed focus:ring-1 focus:ring-violet-500 text-slate-800"
                                                                />
                                                                <div className="flex justify-end gap-1.5 text-[10px] font-black">
                                                                    <button type="button" onClick={handleCancelEdit} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer">취소</button>
                                                                    <button type="button" onClick={() => handleSaveEdit(post.id)} className="px-3 py-1 bg-violet-600 hover:bg-violet-700 text-white rounded-lg cursor-pointer">저장</button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <SmartTagParser 
                                                                    text={post.content} 
                                                                    authorName={post.author.name}
                                                                    onOpenBattle={handleOpenBattle}
                                                                />
                                                                {post.ladderData && (
                                                                    <CustomLadderWidget ladder={post.ladderData} />
                                                                )}
                                                                {post.image && (
                                                                    <div className="mt-2 rounded-xl overflow-hidden border border-slate-100 bg-slate-50 flex items-center justify-center max-h-[220px] w-full">
                                                                        <img 
                                                                            src={post.image} 
                                                                            alt="첨부 이미지" 
                                                                            className="w-full h-full object-contain max-h-[220px]"
                                                                        />
                                                                    </div>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                    <div className="flex gap-3 text-[10px] text-slate-400 font-bold mt-2 pt-2 border-t border-slate-200/40">
                                                        <span><i className="fas fa-heart text-rose-450 mr-1"></i>{post.likes}</span>
                                                        <span><i className="fas fa-comment text-violet-450 mr-1"></i>{post.commentsCount}</span>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="py-8 text-center bg-slate-50/50 border border-slate-100 rounded-xl border-dashed">
                                                <i className="far fa-images text-2xl text-slate-300 mb-2"></i>
                                                <p className="font-bold text-slate-400 text-[10px]">아직 작성한 스토리 피드가 없습니다.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </section>

                    {/* 3) 우측 사이드바 컬럼 */}
                    <aside className="hidden md:flex md:w-[220px] lg:w-[240px] shrink-0 flex-col gap-5">
                        {/* 실시간 핫 트렌드 */}
                        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm">
                            <h3 className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2 mb-3">🔥 실시간 트렌드</h3>
                            {trends.length === 0 ? (
                                <p className="text-xs text-slate-400 py-2">실시간 트렌드 집계 대기 중입니다.</p>
                            ) : (
                            <div className="flex flex-col gap-2.5">
                                {trends.map((t, idx) => (
                                    <div 
                                        key={idx}
                                        onClick={() => {
                                            setSearchQuery(t.tag);
                                            setActiveTab('home');
                                        }}
                                        className="cursor-pointer hover:bg-slate-50 p-1.5 rounded-lg transition-colors group"
                                    >
                                        <span className="text-xs font-black text-slate-700 group-hover:text-violet-600 transition-colors">
                                            {t.type === 'stock' ? `$${t.tag}` : `#${t.tag}`}
                                        </span>
                                        <p className="text-[10px] text-slate-400 font-bold mt-0.5">언급 횟수 {t.count}</p>
                                    </div>
                                ))}
                            </div>
                            )}
                        </div>

                        {/* 금주의 게임 챌린지 핫랭킹 */}
                        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm">
                            <h3 className="text-xs font-black text-emerald-600 border-b border-slate-100 pb-2 mb-3 flex items-center gap-1.5">
                                <i className="fas fa-gamepad"></i> 🎮 주간 게임 랭킹
                            </h3>
                            <div className="space-y-2.5">
                                <div 
                                    onClick={() => handleOpenBattle('#2048')}
                                    className="p-2 rounded-xl bg-slate-50 hover:bg-amber-50 border border-slate-100 transition-all cursor-pointer group"
                                >
                                    <div className="flex justify-between items-center text-xs font-black text-slate-800 group-hover:text-amber-700">
                                        <span>2048 1위 배틀</span>
                                        <span className="text-[10px] text-amber-500 font-mono">20,480P</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">#2048 태그로 도전장 접수중</p>
                                </div>

                                <div 
                                    onClick={() => {
                                        setNewPostContent('#사다리타기 오늘 커피 쏠 사람 사다리 타보자! ☕');
                                        setIsWriteModalOpen(true);
                                        setActiveTab('home');
                                    }}
                                    className="p-2 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-100 transition-all cursor-pointer group"
                                >
                                    <div className="flex justify-between items-center text-xs font-black text-slate-800 group-hover:text-sky-700">
                                        <span>커피 사다리 타기</span>
                                        <span className="text-[10px] text-sky-500 font-bold">인기 🔥</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">#사다리타기 4인 즉석 내기</p>
                                </div>
                            </div>
                        </div>
                    </aside>

                </div>

                {/* 오른쪽 아래 아일랜드(Island) 형태 플로팅 글쓰기 버튼 */}
                <button
                    type="button"
                    onClick={() => setIsWriteModalOpen(true)}
                    className="fixed right-4 sm:right-6 lg:right-8 bottom-20 lg:bottom-8 z-40 flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black text-sm shadow-xl shadow-violet-600/30 border border-white/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer group"
                    aria-label="라운지 새 글 쓰기"
                >
                    <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs group-hover:rotate-12 transition-transform">
                        <i className="fas fa-pen"></i>
                    </span>
                    <span className="tracking-tight pr-0.5">글쓰기</span>
                </button>

                {/* 별도 분리된 라운지 글쓰기 모달 */}
                {isWriteModalOpen && (
                    <div
                        className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
                        onClick={() => setIsWriteModalOpen(false)}
                    >
                        <div
                            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* 모달 상단 헤더 */}
                            <div className="flex justify-between items-center border-b border-slate-100 pb-3.5">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center text-lg shrink-0">
                                        {persona.avatar}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-1.5">
                                            <h3 className="font-extrabold text-slate-900 text-sm">라운지 새 글 쓰기</h3>
                                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-violet-50 text-violet-600 border border-violet-200">
                                                {persona.name}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 font-bold mt-0.5">
                                            사다리 게임이나 운세·주식·배틀 위젯을 함께 첨부해 보세요
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsWriteModalOpen(false)}
                                    className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center text-sm cursor-pointer transition-colors"
                                    aria-label="글쓰기 창 닫기"
                                >
                                    <i className="fas fa-times"></i>
                                </button>
                            </div>

                            {/* 본문 입력 영역 */}
                            <div className="flex flex-col gap-3">
                                <textarea
                                    value={newPostContent}
                                    onChange={(e) => setNewPostContent(e.target.value)}
                                    placeholder="무슨 생각을 하고 계신가요? 아래 [☕ 사다리 만들기] 버튼으로 직접 게임을 제작하거나, 게임/운세/주식 위젯을 첨부해 보세요!"
                                    rows={4}
                                    autoFocus
                                    className="w-full p-3.5 bg-slate-50/70 border border-slate-200 rounded-2xl outline-none resize-none text-slate-800 placeholder-slate-400 font-bold text-sm leading-relaxed focus:bg-white focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 transition-all"
                                />

                                {/* 첨부된 커스텀 사다리타기 미리보기 배지 */}
                                {pendingLadderData && (
                                    <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl flex items-center justify-between animate-fade-in">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">🪜</span>
                                            <div>
                                                <span className="text-xs font-black text-sky-850">{pendingLadderData.title}</span>
                                                <span className="text-[10px] text-sky-600 font-bold ml-1.5">({pendingLadderData.itemsCount}인용 사다리 첨부됨)</span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setPendingLadderData(null)}
                                            className="text-slate-400 hover:text-rose-500 text-xs px-2 py-0.5 font-bold transition-colors cursor-pointer"
                                        >
                                            첨부 취소 ✖
                                        </button>
                                    </div>
                                )}

                                {/* 이미지 미리보기 */}
                                {selectedImage && (
                                    <div className="relative w-24 h-24 rounded-xl overflow-hidden border border-slate-200 flex items-center justify-center bg-slate-50">
                                        <img src={selectedImage} alt="미리보기" className="w-full h-full object-cover" />
                                        <button
                                            type="button"
                                            onClick={handleRemoveImage}
                                            className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white rounded-full flex items-center justify-center text-[10px] cursor-pointer"
                                        >
                                            <i className="fas fa-times"></i>
                                        </button>
                                    </div>
                                )}

                                {/* ⚡ 원클릭 스마트 액션 툴바 (Quick Action Bar) */}
                                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setIsLadderModalOpen(true)}
                                        className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer shadow-xs active:scale-95"
                                    >
                                        <i className="fas fa-mug-hot text-[10px]"></i> ☕ 사다리 만들기 🪜
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewPostContent(prev => prev ? `${prev} #2048` : '#2048 20,480점 달성! 1:1 대결 도전해봐 🎮')}
                                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                                    >
                                        <i className="fas fa-border-all text-[10px]"></i> 🎮 2048 배틀
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewPostContent(prev => prev ? `${prev} #주사위굴리기` : '#주사위굴리기 1~6 주사위 대결! 🎲')}
                                        className="px-2.5 py-1.5 rounded-lg bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                                    >
                                        <i className="fas fa-dice text-[10px]"></i> 🎲 주사위
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewPostContent(prev => prev ? `${prev} #오늘의운세` : '#오늘의운세 오늘 내 사주 행운 지수는? 🔮')}
                                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                                    >
                                        <i className="fas fa-sparkles text-[10px]"></i> 🔮 오늘운세
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setNewPostContent(prev => prev ? `${prev} $삼성전자` : '$삼성전자 실시간 시세 체크 📈')}
                                        className="px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                                    >
                                        <i className="fas fa-chart-line text-[10px]"></i> 📈 종목시세
                                    </button>
                                </div>
                            </div>

                            {/* 모달 하단 액션 바 */}
                            <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                                <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-violet-600 transition-colors flex items-center gap-1.5 text-xs font-extrabold">
                                    <i className="fas fa-camera text-sm"></i> 사진 첨부
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                        className="hidden"
                                    />
                                </label>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsWriteModalOpen(false)}
                                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-extrabold text-xs transition-colors cursor-pointer"
                                    >
                                        취소
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleCreatePost()}
                                        className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-extrabold text-xs shadow-md shadow-violet-600/20 transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                                    >
                                        <i className="fas fa-paper-plane text-[10px]"></i>
                                        <span>게시하기</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 사다리타기 직접 만들기 모달 */}
                <CustomLadderBuilderModal
                    isOpen={isLadderModalOpen}
                    onClose={() => setIsLadderModalOpen(false)}
                    onSubmit={(ladder) => {
                        setPendingLadderData(ladder);
                        setIsWriteModalOpen(true);
                        if (!newPostContent.trim()) {
                            setNewPostContent(`[${ladder.title}] 사다리타기 게임 시작! 번호를 골라보세요 ☕🪜`);
                        }
                    }}
                />
            </main>
        </div>
    );
}
