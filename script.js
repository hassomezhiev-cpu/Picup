// ========== CUSTOM POPUP FUNCTION ==========
function showPopup(message, type = 'info', title = '') {
    const popup = document.getElementById('customPopup');
    const popupIcon = document.getElementById('popupIcon');
    const popupTitle = document.getElementById('popupTitle');
    const popupMessage = document.getElementById('popupMessage');
    const popupBtn = document.getElementById('popupBtn');
    const popupCancelBtn = document.getElementById('popupCancelBtn');
    
    // Hide cancel button for regular popups
    popupCancelBtn.style.display = 'none';
    popupBtn.textContent = 'OK';
    
    // Set icon based on type
    popupIcon.className = 'custom-popup-icon ' + type;
    switch(type) {
        case 'success':
            popupIcon.textContent = '✓';
            popupTitle.textContent = title || 'Success!';
            break;
        case 'error':
            popupIcon.textContent = '✕';
            popupTitle.textContent = title || 'Error';
            break;
        case 'warning':
            popupIcon.textContent = '!';
            popupTitle.textContent = title || 'Warning';
            break;
        default:
            popupIcon.textContent = 'i';
            popupTitle.textContent = title || 'Notice';
    }
    
    popupMessage.textContent = message;
    popup.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    // Close handlers
    const closePopup = () => {
        popup.classList.remove('active');
        document.body.style.overflow = 'auto';
    };
    
    popupBtn.onclick = closePopup;
    popup.querySelector('.custom-popup-overlay').onclick = closePopup;
}

// Custom confirm dialog - returns a Promise
function showConfirm(message, title = 'Confirm') {
    return new Promise((resolve) => {
        const popup = document.getElementById('customPopup');
        const popupIcon = document.getElementById('popupIcon');
        const popupTitle = document.getElementById('popupTitle');
        const popupMessage = document.getElementById('popupMessage');
        const popupBtn = document.getElementById('popupBtn');
        const popupCancelBtn = document.getElementById('popupCancelBtn');
        
        // Show cancel button for confirm dialogs
        popupCancelBtn.style.display = 'block';
        popupBtn.textContent = 'Yes';
        
        // Set warning style
        popupIcon.className = 'custom-popup-icon warning';
        popupIcon.textContent = '!';
        popupTitle.textContent = title;
        popupMessage.textContent = message;
        
        popup.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        const closePopup = (result) => {
            popup.classList.remove('active');
            document.body.style.overflow = 'auto';
            resolve(result);
        };
        
        popupBtn.onclick = () => closePopup(true);
        popupCancelBtn.onclick = () => closePopup(false);
        popup.querySelector('.custom-popup-overlay').onclick = () => closePopup(false);
    });
}

// ========== IMAGE UPLOAD ==========
const uploadBtn = document.querySelector('.btn-primary');
const gallery = document.querySelector('.gallery');
let uploadedImages = [];
let currentUser = null;

// ADMIN ACCOUNT - has full control
const ADMIN_EMAIL = 'hasso.mezhiev@gmail.com';
let isAdmin = false;

// Comment text is user input, so it must never be treated as HTML
function escapeHTML(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}


// Instagram-style heart: an outline that fills solid red when liked.
// Uses fill="currentColor" so CSS controls the inside, and stroke for the outline.
function heartSVG() {
    return `
        <svg class="heart-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
        </svg>
    `;
}

const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'image/*';
fileInput.multiple = true;
fileInput.style.display = 'none';
document.body.appendChild(fileInput);

const categoryModal = document.getElementById('categoryModal');
const imageNameInput = document.getElementById('imageNameInput');
const categoryButtons = document.querySelectorAll('.category-option');
const confirmUploadBtn = document.getElementById('confirmUpload');
const cancelUploadBtn = document.getElementById('cancelUpload');
const categoryOverlay = document.querySelector('.category-overlay');

let selectedCategory = null;
let pendingFiles = [];

if (uploadBtn) {
    uploadBtn.addEventListener('click', () => {
        if (!currentUser) {
            showPopup('You must be logged in to upload images!\n\nClick "Login" to create an account.');
            return;
        }
        fileInput.click();
    });
}

// A Firestore document caps at 1 MiB and base64 inflates a file by ~33%,
// so anything over ~700 KB cannot be stored. Catch it here with a clear
// message instead of letting the write fail with a cryptic error.
const MAX_FILE_BYTES = 700 * 1024;
const MAX_FILES_PER_UPLOAD = 10;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function formatBytes(bytes) {
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    fileInput.value = '';

    if (files.length === 0) return;

    if (files.length > MAX_FILES_PER_UPLOAD) {
        showPopup(
            `You can upload ${MAX_FILES_PER_UPLOAD} images at a time. You picked ${files.length}.`,
            'warning',
            'Too many files'
        );
        return;
    }

    const accepted = [];
    const tooBig = [];
    const wrongType = [];

    for (const file of files) {
        // The accept attribute is only a hint - a user can pick any file
        if (!ALLOWED_TYPES.includes(file.type)) {
            wrongType.push(file.name);
        } else if (file.size > MAX_FILE_BYTES) {
            tooBig.push(`${file.name} (${formatBytes(file.size)})`);
        } else {
            accepted.push(file);
        }
    }

    if (wrongType.length > 0) {
        showPopup(
            `Only JPG, PNG, WebP and GIF are supported.\n\nSkipped: ${wrongType.join(', ')}`,
            'warning',
            'Unsupported file'
        );
    }

    if (tooBig.length > 0) {
        showPopup(
            `Images must be under 700 KB.\n\nToo large: ${tooBig.join(', ')}\n\nTry resizing or compressing them first.`,
            'warning',
            'File too large'
        );
    }

    if (accepted.length > 0) {
        pendingFiles = accepted;
        openCategoryModal();
    }
});

function openCategoryModal() {
    categoryModal.classList.add('active');
    imageNameInput.value = '';
    selectedCategory = null;
    categoryButtons.forEach(btn => btn.classList.remove('selected'));
    document.body.style.overflow = 'hidden';
}

function closeCategoryModal() {
    categoryModal.classList.remove('active');
    document.body.style.overflow = 'auto';
    pendingFiles = [];
}

categoryButtons.forEach(button => {
    button.addEventListener('click', () => {
        categoryButtons.forEach(btn => btn.classList.remove('selected'));
        button.classList.add('selected');
        selectedCategory = button.dataset.category;
    });
});

confirmUploadBtn.addEventListener('click', () => {
    const imageName = imageNameInput.value.trim();
    if (!imageName) {
        showPopup('Please enter an image name!', 'warning', 'Missing Name');
        return;
    }
    if (!selectedCategory) {
        showPopup('Please choose a category!', 'warning', 'Missing Category');
        return;
    }
    pendingFiles.forEach(file => {
        if (file.type.startsWith('image/')) {
            uploadImage(file, imageName, selectedCategory);
        }
    });
    closeCategoryModal();
});

cancelUploadBtn.addEventListener('click', closeCategoryModal);
categoryOverlay.addEventListener('click', closeCategoryModal);

async function uploadImage(file, name, category) {
    const reader = new FileReader();
    reader.onload = async (e) => {
        const imageData = {
            url: e.target.result,
            name: name,
            category: category,
            uploadDate: new Date(),
            uploadedBy: currentUser ? currentUser.uid : 'anonymous',
            likes: 0,
            likedBy: []
        };

        // Save to Firestore
        if (currentUser) {
            try {
                const { collection, addDoc } = window.firebaseDBFunctions;
                const docRef = await addDoc(collection(window.firebaseDB, 'images'), imageData);
                imageData.id = docRef.id;
                console.log('Image saved with ID:', docRef.id);
            } catch (error) {
                console.error('Error saving:', error);
            }
        }

        uploadedImages.unshift(imageData);
        displayImages();
    };
    reader.readAsDataURL(file);
}

// Load images from Firestore (show all images in gallery)
async function loadImagesFromFirestore() {
    console.log('Loading images from Firestore...');
    console.log('Current user:', currentUser ? currentUser.uid : 'Not logged in');
    
    try {
        const { collection, getDocs } = window.firebaseDBFunctions;
        const querySnapshot = await getDocs(collection(window.firebaseDB, 'images'));
        
        console.log('Found', querySnapshot.docs.length, 'images in database');

        uploadedImages = [];

        // Show ALL images - no privacy filter in main gallery
        for (const docSnapshot of querySnapshot.docs) {
            const imageData = { id: docSnapshot.id, ...docSnapshot.data() };

            // The Travel category was renamed to Games. Images uploaded before
            // the rename still say "Travel", so map them across or they would
            // vanish from every filter except All.
            if (imageData.category === 'Travel') {
                imageData.category = 'Games';
            }

            uploadedImages.push(imageData);
        }

        console.log('Showing', uploadedImages.length, 'images');

        // Automatically drop likes from accounts that no longer exist and
        // keep the counter honest. Runs on every load, writes only if wrong.
        await autoCleanLikes();

        // Sort by date (newest first)
        uploadedImages.sort((a, b) => {
            const dateA = a.uploadDate?.toDate ? a.uploadDate.toDate() : new Date(a.uploadDate);
            const dateB = b.uploadDate?.toDate ? b.uploadDate.toDate() : new Date(b.uploadDate);
            return dateB - dateA;
        });

        displayImages();
        hideLoadingOverlay();
    } catch (error) {
        console.error('Error loading images:', error);
        displayImages(); // Show placeholders even on error
        hideLoadingOverlay();
    }
}

// Hide loading overlay
function hideLoadingOverlay() {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

// ========== IMAGE VIEW PAGE (Pinterest style) ==========
const imageViewPage = document.getElementById('imageViewPage');
let currentViewingImage = null;

async function openImageViewPage(index) {
    const image = uploadedImages[index];
    currentViewingImage = image;
    
    // Hide other pages
    document.querySelector('.gallery-container').style.display = 'none';
    document.querySelector('.filter-section').style.display = 'none';
    if (profilePage) profilePage.style.display = 'none';
    
    // Show image view page
    imageViewPage.style.display = 'block';
    imageViewPage.innerHTML = '';
    
    // Get uploader info
    let uploaderName = 'Anonymous';
    let uploaderAvatar = '';
    let uploaderId = image.uploadedBy;
    
    if (image.uploadedBy && image.uploadedBy !== 'anonymous') {
        try {
            const { doc, getDoc } = window.firebaseDBFunctions;
            const uploaderDoc = await getDoc(doc(window.firebaseDB, 'users', image.uploadedBy));
            if (uploaderDoc.exists()) {
                const uploaderData = uploaderDoc.data();
                uploaderName = `${uploaderData.firstName} ${uploaderData.lastName}`;
                uploaderAvatar = uploaderData.avatar;
            }
        } catch (error) {
            console.error('Error loading uploader:', error);
        }
    }
    
    // Check if user has liked this image
    const isLiked = currentUser && image.likedBy && image.likedBy.includes(currentUser.uid);
    
    // Check if user can edit (owner or admin)
    const canEdit = currentUser && (image.uploadedBy === currentUser.uid || isAdmin);
    
    // Get related images (same category, excluding current)
    const relatedImages = uploadedImages.filter(img => 
        img.category === image.category && img.id !== image.id
    ).slice(0, 12);
    
    // Build the page
    imageViewPage.innerHTML = `
        <div class="image-view-container">
            <button class="image-view-back" onclick="closeImageViewPage()">
                ← Back
            </button>
            
            <div class="image-view-main">
                <div class="image-view-left">
                    <img src="${image.url}" alt="${escapeHTML(image.name)}" class="image-view-image">
                </div>
                
                <div class="image-view-right">
                    <div class="image-view-actions">
                        <button class="image-view-like-btn ${isLiked ? 'liked' : ''}" id="imageViewLikeBtn" onclick="toggleImageViewLike()">
                            ${heartSVG()}
                            <span id="imageViewLikeCount">${image.likes || 0}</span>
                        </button>
                        <button class="image-view-share-btn" onclick="openShareModal()">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                                <polyline points="16 6 12 2 8 6"></polyline>
                                <line x1="12" y1="2" x2="12" y2="15"></line>
                            </svg>
                            Share
                        </button>
                        ${canEdit ? `
                            <button class="image-view-edit-btn" onclick="openImageViewEdit()">Edit</button>
                            <button class="image-view-delete-btn" onclick="deleteImageFromView()">Delete</button>
                        ` : ''}
                    </div>
                    
                    <h1 class="image-view-title">${escapeHTML(image.name)}</h1>
                    
                    <div class="image-view-category">
                        <span class="category-tag">${escapeHTML(image.category)}</span>
                    </div>
                    
                    <div class="image-view-uploader" ${currentUser && uploaderId !== 'anonymous' ? `onclick="viewUserProfileFromImageView('${uploaderId}')"` : ''}>
                        ${uploaderAvatar ? `<img src="${uploaderAvatar}" alt="${escapeHTML(uploaderName)}" class="uploader-avatar">` : ''}
                        <div class="uploader-info">
                            <span class="uploader-label">Uploaded by</span>
                            <span class="uploader-name">${escapeHTML(uploaderName)}</span>
                        </div>
                    </div>
                    
                    <div class="comments-section">
                        <h3 class="comments-heading">
                            Comments <span class="comments-count" id="commentsCount">0</span>
                        </h3>
                        <div class="comments-list" id="commentsList">
                            <p class="comments-empty">Loading comments...</p>
                        </div>
                        ${currentUser ? `
                            <div class="comment-form">
                                <textarea id="commentInput" class="comment-input" rows="1"
                                    placeholder="Add a comment..." maxlength="500"></textarea>
                                <button class="comment-submit-btn" id="commentSubmitBtn"
                                    onclick="postComment()">Post</button>
                            </div>
                        ` : `
                            <p class="comments-login-hint">Log in to leave a comment.</p>
                        `}
                    </div>
                    
                    <div class="image-view-edit-container" id="imageViewEditContainer" style="display: none;">
                        <div class="form-group">
                            <label>Image name:</label>
                            <input type="text" id="imageViewEditName" class="edit-input" value="${escapeHTML(image.name)}">
                        </div>
                        <div class="edit-actions">
                            <button class="save-btn" onclick="saveImageViewEdit()">Save</button>
                            <button class="cancel-btn" onclick="closeImageViewEdit()">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
            
            ${relatedImages.length > 0 ? `
                <div class="image-view-related">
                    <h2>More in ${escapeHTML(image.category)}</h2>
                    <div class="related-gallery">
                        ${relatedImages.map((relImg) => {
                            const relIndex = uploadedImages.indexOf(relImg);
                            return `
                                <div class="related-image-card" onclick="openImageViewPage(${relIndex})">
                                    <img src="${relImg.url}" alt="${relImg.name}">
                                    <div class="related-image-info">
                                        <span class="related-image-name">${escapeHTML(relImg.name)}</span>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            ` : ''}
        </div>
    `;
    
    // Scroll to top
    window.scrollTo(0, 0);
    localStorage.setItem('currentPage', 'imageView');
    localStorage.setItem('currentImageId', image.id);

    // Load comments and wire up the input
    renderComments();
    setupCommentInput();
}

function closeImageViewPage() {
    imageViewPage.style.display = 'none';
    document.querySelector('.gallery-container').style.display = 'block';
    document.querySelector('.filter-section').style.display = 'block';
    localStorage.setItem('currentPage', 'main');
    localStorage.removeItem('currentImageId');
}

// Go back to gallery from anywhere (used by logo click)
function goToGallery() {
    // Hide all pages
    if (imageViewPage) imageViewPage.style.display = 'none';
    if (profilePage) profilePage.style.display = 'none';
    
    // Show gallery
    document.querySelector('.gallery-container').style.display = 'block';
    document.querySelector('.filter-section').style.display = 'block';
    
    // Update localStorage
    localStorage.setItem('currentPage', 'main');
    localStorage.removeItem('currentImageId');
    
    // Scroll to top
    window.scrollTo(0, 0);
}

// Toggle like from image view page
async function toggleImageViewLike() {
    if (!currentUser) {
        showPopup('You must be logged in to like images!', 'warning', 'Login Required');
        return;
    }
    
    const image = currentViewingImage;
    if (!image) return;
    
    if (!image.likedBy) image.likedBy = [];
    if (!image.likes) image.likes = 0;
    
    const likeBtn = document.getElementById('imageViewLikeBtn');
    const likeCount = document.getElementById('imageViewLikeCount');
    
    const userLikedIndex = image.likedBy.indexOf(currentUser.uid);
    if (userLikedIndex > -1) {
        // Unlike
        image.likedBy.splice(userLikedIndex, 1);
        image.likes--;
        likeBtn.classList.remove('liked');
    } else {
        // Like
        image.likedBy.push(currentUser.uid);
        image.likes++;
        likeBtn.classList.add('liked');
    }
    
    likeCount.textContent = image.likes;
    
    // Save to Firestore
    if (image.id) {
        try {
            const { doc, updateDoc } = window.firebaseDBFunctions;
            await updateDoc(doc(window.firebaseDB, 'images', image.id), {
                likes: image.likes,
                likedBy: image.likedBy
            });
        } catch (error) {
            console.error('Error updating likes:', error);
        }
    }
}

// Open edit form
function openImageViewEdit() {
    document.getElementById('imageViewEditContainer').style.display = 'block';
}

function closeImageViewEdit() {
    document.getElementById('imageViewEditContainer').style.display = 'none';
}

// Save edit
async function saveImageViewEdit() {
    const newName = document.getElementById('imageViewEditName').value.trim();
    if (!newName) {
        showPopup('Please enter a name!', 'warning', 'Missing Name');
        return;
    }
    
    currentViewingImage.name = newName;
    
    // Update in Firestore
    if (currentViewingImage.id) {
        try {
            const { doc, updateDoc } = window.firebaseDBFunctions;
            await updateDoc(doc(window.firebaseDB, 'images', currentViewingImage.id), {
                name: newName
            });
        } catch (error) {
            console.error('Error updating image:', error);
        }
    }
    
    // Update title on page
    document.querySelector('.image-view-title').textContent = newName;
    closeImageViewEdit();
    displayImages();
}

// Delete image from view page
async function deleteImageFromView() {
    const confirmed = await showConfirm('Are you sure you want to delete this image?', 'Delete Image');
    if (!confirmed) return;
    
    const image = currentViewingImage;
    
    // Delete from Firestore
    if (image.id) {
        try {
            const { doc, deleteDoc } = window.firebaseDBFunctions;
            await deleteDoc(doc(window.firebaseDB, 'images', image.id));
        } catch (error) {
            console.error('Error deleting from Firestore:', error);
        }
    }
    
    // Delete from local array
    const index = uploadedImages.indexOf(image);
    if (index > -1) {
        uploadedImages.splice(index, 1);
    }
    
    showPopup('Image deleted successfully!', 'success', 'Deleted');
    closeImageViewPage();
    displayImages();
}

// View user profile from image view page
async function viewUserProfileFromImageView(userId) {
    if (!currentUser) {
        showPopup('You must be logged in to view profiles.', 'warning', 'Login Required');
        return;
    }
    
    try {
        const { doc, getDoc } = window.firebaseDBFunctions;
        const userDoc = await getDoc(doc(window.firebaseDB, 'users', userId));
        
        if (userDoc.exists()) {
            const userData = userDoc.data();
            
            // Check if profile is private
            if (userData.isPrivate && userId !== currentUser.uid && !isAdmin) {
                showPopup('This profile is private.', 'warning', 'Private Profile');
                return;
            }
            
            imageViewPage.style.display = 'none';
            showUserProfile(userId, userData);
        }
    } catch (error) {
        console.error('Error viewing profile:', error);
    }
}

// ========== COMMENTS ==========

// Turns a stored timestamp into "2h ago" style text
function formatCommentTime(value) {
    if (!value) return '';
    const date = value?.toDate ? value.toDate() : new Date(value);
    if (isNaN(date.getTime())) return '';

    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';

    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;

    return date.toLocaleDateString();
}

function renderComments() {
    const listEl = document.getElementById('commentsList');
    const countEl = document.getElementById('commentsCount');
    if (!listEl || !currentViewingImage) return;

    const comments = Array.isArray(currentViewingImage.comments)
        ? [...currentViewingImage.comments]
        : [];

    // Newest first
    comments.sort((a, b) => {
        const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
        const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
        return dateB - dateA;
    });

    if (countEl) countEl.textContent = comments.length;

    if (comments.length === 0) {
        listEl.innerHTML = '<p class="comments-empty">Start the conversation.</p>';
        return;
    }

    listEl.innerHTML = comments.map(comment => {
        const canDelete = currentUser &&
            (comment.userId === currentUser.uid || isAdmin);

        return `
            <div class="comment-item">
                ${comment.userAvatar
                    ? `<img src="${comment.userAvatar}" alt="" class="comment-avatar">`
                    : '<div class="comment-avatar comment-avatar-blank"></div>'}
                <div class="comment-body">
                    <div class="comment-meta">
                        <span class="comment-author">${escapeHTML(comment.userName || 'Unknown')}</span>
                        <span class="comment-time">${formatCommentTime(comment.createdAt)}</span>
                    </div>
                    <p class="comment-text">${escapeHTML(comment.text)}</p>
                </div>
                ${canDelete
                    ? `<button class="comment-delete-btn" title="Delete comment"
                          onclick="deleteComment('${comment.id}')">&times;</button>`
                    : ''}
            </div>
        `;
    }).join('');
}

// Auto-grow the textarea and allow Enter to post
function setupCommentInput() {
    const input = document.getElementById('commentInput');
    if (!input) return;

    input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    });

    input.addEventListener('keydown', (e) => {
        // Enter posts, Shift+Enter makes a new line
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            postComment();
        }
    });
}

async function postComment() {
    if (!currentUser) {
        showPopup('You must be logged in to comment!', 'warning', 'Login Required');
        return;
    }
    if (!currentViewingImage || !currentViewingImage.id) return;

    const input = document.getElementById('commentInput');
    const submitBtn = document.getElementById('commentSubmitBtn');
    if (!input) return;

    const text = input.value.trim();
    if (!text) return;

    // Block double-posting while the write is in flight
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Posting...';
    }

    try {
        const { doc, getDoc, updateDoc, arrayUnion } = window.firebaseDBFunctions;

        // Pull the commenter's display name and avatar
        let userName = 'Unknown';
        let userAvatar = '';
        const userDoc = await getDoc(doc(window.firebaseDB, 'users', currentUser.uid));
        if (userDoc.exists()) {
            const userData = userDoc.data();
            userName = `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Unknown';
            userAvatar = userData.avatar || '';
        }

        const comment = {
            // Random id so a comment can be deleted individually later
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            userId: currentUser.uid,
            userName,
            userAvatar,
            text,
            // serverTimestamp() is not allowed inside an array, so store an ISO string
            createdAt: new Date().toISOString()
        };

        await updateDoc(doc(window.firebaseDB, 'images', currentViewingImage.id), {
            comments: arrayUnion(comment)
        });

        // Update local copies so the UI reflects it instantly
        if (!Array.isArray(currentViewingImage.comments)) currentViewingImage.comments = [];
        currentViewingImage.comments.push(comment);

        const galleryCopy = uploadedImages.find(img => img.id === currentViewingImage.id);
        if (galleryCopy && galleryCopy !== currentViewingImage) {
            if (!Array.isArray(galleryCopy.comments)) galleryCopy.comments = [];
            galleryCopy.comments.push(comment);
        }

        input.value = '';
        input.style.height = 'auto';
        renderComments();
    } catch (error) {
        console.error('Error posting comment:', error);
        showPopup('Could not post comment: ' + error.message, 'error', 'Error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Post';
        }
    }
}

async function deleteComment(commentId) {
    if (!currentUser || !currentViewingImage || !currentViewingImage.id) return;

    const comments = Array.isArray(currentViewingImage.comments)
        ? currentViewingImage.comments
        : [];
    const target = comments.find(c => c.id === commentId);
    if (!target) return;

    // Only the author or an admin may delete
    if (target.userId !== currentUser.uid && !isAdmin) {
        showPopup('You can only delete your own comments.', 'error', 'Not Allowed');
        return;
    }

    const confirmed = await showConfirm('Delete this comment?', 'Delete Comment');
    if (!confirmed) return;

    try {
        const { doc, updateDoc } = window.firebaseDBFunctions;
        const remaining = comments.filter(c => c.id !== commentId);

        await updateDoc(doc(window.firebaseDB, 'images', currentViewingImage.id), {
            comments: remaining
        });

        currentViewingImage.comments = remaining;

        const galleryCopy = uploadedImages.find(img => img.id === currentViewingImage.id);
        if (galleryCopy && galleryCopy !== currentViewingImage) {
            galleryCopy.comments = remaining;
        }

        renderComments();
    } catch (error) {
        console.error('Error deleting comment:', error);
        showPopup('Could not delete comment: ' + error.message, 'error', 'Error');
    }
}

window.postComment = postComment;
window.deleteComment = deleteComment;

// ========== SHARE FUNCTIONALITY ==========
function openShareModal() {
    const image = currentViewingImage;
    if (!image) return;
    
    // Get the share URL - use current page URL or construct one
    const shareUrl = window.location.href;
    const shareTitle = image.name;
    const shareText = `Kolla in "${image.name}" på PicUp!`;
    
    // Create share modal
    const shareModal = document.createElement('div');
    shareModal.className = 'share-modal-overlay';
    shareModal.id = 'shareModal';
    shareModal.innerHTML = `
        <div class="share-modal">
            <div class="share-modal-header">
                <h3>Dela</h3>
                <button class="share-modal-close" onclick="closeShareModal()">✕</button>
            </div>
            <div class="share-modal-content">
                <div class="share-options">
                    <button class="share-option" onclick="shareVia('whatsapp')">
                        <div class="share-icon whatsapp">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                            </svg>
                        </div>
                        <span>WhatsApp</span>
                    </button>
                    <button class="share-option" onclick="shareVia('messenger')">
                        <div class="share-icon messenger">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.301 2.246.464 3.443.464 6.627 0 12-4.975 12-11.111S18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z"/>
                            </svg>
                        </div>
                        <span>Messenger</span>
                    </button>
                    <button class="share-option" onclick="shareVia('sms')">
                        <div class="share-icon sms">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/>
                            </svg>
                        </div>
                        <span>SMS</span>
                    </button>
                    <button class="share-option" onclick="shareVia('email')">
                        <div class="share-icon email">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/>
                            </svg>
                        </div>
                        <span>Email</span>
                    </button>
                    <button class="share-option" onclick="shareVia('twitter')">
                        <div class="share-icon twitter">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                        </div>
                        <span>X</span>
                    </button>
                    <button class="share-option" onclick="shareVia('telegram')">
                        <div class="share-icon telegram">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                            </svg>
                        </div>
                        <span>Telegram</span>
                    </button>
                    <button class="share-option" onclick="shareVia('facebook')">
                        <div class="share-icon facebook">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                            </svg>
                        </div>
                        <span>Facebook</span>
                    </button>
                    <button class="share-option" onclick="shareVia('copy')">
                        <div class="share-icon copy">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                            </svg>
                        </div>
                        <span>Kopiera länk</span>
                    </button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(shareModal);
    document.body.style.overflow = 'hidden';
    
    // Close on overlay click
    shareModal.addEventListener('click', (e) => {
        if (e.target === shareModal) {
            closeShareModal();
        }
    });
}

function closeShareModal() {
    const modal = document.getElementById('shareModal');
    if (modal) {
        modal.remove();
        document.body.style.overflow = 'auto';
    }
}

function shareVia(platform) {
    const image = currentViewingImage;
    if (!image) return;
    
    const shareUrl = encodeURIComponent(window.location.href);
    const shareTitle = encodeURIComponent(image.name);
    const shareText = encodeURIComponent(`Kolla in "${image.name}" på PicUp!`);
    
    let url = '';
    
    switch(platform) {
        case 'whatsapp':
            url = `https://wa.me/?text=${shareText}%20${shareUrl}`;
            break;
        case 'messenger':
            url = `https://www.facebook.com/dialog/send?link=${shareUrl}&app_id=291494419107518&redirect_uri=${shareUrl}`;
            break;
        case 'sms':
            url = `sms:?body=${shareText}%20${decodeURIComponent(shareUrl)}`;
            break;
        case 'email':
            url = `mailto:?subject=${shareTitle}&body=${shareText}%20${decodeURIComponent(shareUrl)}`;
            break;
        case 'twitter':
            url = `https://twitter.com/intent/tweet?text=${shareText}&url=${shareUrl}`;
            break;
        case 'telegram':
            url = `https://t.me/share/url?url=${shareUrl}&text=${shareText}`;
            break;
        case 'facebook':
            url = `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`;
            break;
        case 'copy':
            navigator.clipboard.writeText(window.location.href).then(() => {
                showPopup('Länken har kopierats!', 'success', 'Kopierad');
                closeShareModal();
            }).catch(() => {
                showPopup('Kunde inte kopiera länken', 'error', 'Fel');
            });
            return;
    }
    
    if (url) {
        window.open(url, '_blank', 'width=600,height=400');
        closeShareModal();
    }
}

// Make functions global
window.openShareModal = openShareModal;
window.closeShareModal = closeShareModal;
window.shareVia = shareVia;

// Make functions global
window.openImageViewPage = openImageViewPage;
window.closeImageViewPage = closeImageViewPage;
window.goToGallery = goToGallery;
window.toggleImageViewLike = toggleImageViewLike;
window.openImageViewEdit = openImageViewEdit;
window.closeImageViewEdit = closeImageViewEdit;
window.saveImageViewEdit = saveImageViewEdit;
window.deleteImageFromView = deleteImageFromView;
window.viewUserProfileFromImageView = viewUserProfileFromImageView;

// ========== LIGHTBOX (kept for backward compatibility but replaced by image view page) ==========
const lightbox = document.getElementById('lightbox');
const lightboxImage = document.getElementById('lightboxImage');
const lightboxTitle = document.getElementById('lightboxTitle');
const lightboxCategory = document.getElementById('lightboxCategory');
const lightboxClose = document.querySelector('.lightbox-close');
const lightboxOverlay = document.querySelector('.lightbox-overlay');
const editNameBtn = document.getElementById('editNameBtn');
const editContainer = document.getElementById('editContainer');
const editNameInput = document.getElementById('editNameInput');
const categoryButtonsEdit = document.querySelectorAll('.category-option-edit');
const saveBtn = document.getElementById('saveBtn');
const cancelBtn = document.getElementById('cancelBtn');

let currentImageIndex = null;
let selectedEditCategory = null;

// Now openLightbox calls the new image view page
async function openLightbox(index) {
    openImageViewPage(index);
}

// View user profile (from lightbox - kept for compatibility)
async function viewUserProfile(userId) {
    if (!userId) return;

    try {
        const { doc, getDoc } = window.firebaseDBFunctions;
        const userDoc = await getDoc(doc(window.firebaseDB, 'users', userId));

        if (userDoc.exists()) {
            const userData = userDoc.data();

            // Check if profile is private
            if (userData.isPrivate && (!currentUser || currentUser.uid !== userId)) {
                showPopup('This profile is private.', 'warning', 'Private Profile');
                return;
            }

            // Close lightbox and show profile
            closeLightbox();
            showUserProfile(userId, userData);
        } else {
            showPopup('User not found.', 'error', 'Not Found');
        }
    } catch (error) {
        console.error('Error viewing profile:', error);
        showPopup('Could not load profile.', 'error', 'Error');
    }
}

// Show user profile modal
function showUserProfile(userId, userData) {
    // Hide image view page if open
    if (imageViewPage) imageViewPage.style.display = 'none';
    
    // Create modal overlay
    const profileModal = document.createElement('div');
    profileModal.className = 'user-profile-modal';
    profileModal.id = 'userProfileModal';

    const userImages = uploadedImages.filter(img => img.uploadedBy === userId);
    const imageCount = userImages.length;
    
    // Admin controls HTML - both Deactivate and Delete buttons
    const adminControls = isAdmin && userId !== currentUser.uid ? `
        <div class="admin-controls">
            <button class="btn-deactivate" onclick="toggleUserDeactivation('${userId}', ${userData.isDeactivated || false})">
                ${userData.isDeactivated ? 'Activate Account' : 'Deactivate Account'}
            </button>
            <button class="btn-delete-user" onclick="deleteUserAccount('${userId}')">
                Delete Account
            </button>
        </div>
    ` : '';

    profileModal.innerHTML = `
        <div class="user-profile-overlay" onclick="closeUserProfile()"></div>
        <div class="user-profile-content">
            <button class="user-profile-close" onclick="closeUserProfile()">&times;</button>
            <div class="user-profile-header">
                <img src="${userData.avatar}" alt="Profile" class="user-profile-avatar">
                <div class="user-profile-info">
                    <h2>${escapeHTML(userData.firstName)} ${escapeHTML(userData.lastName)}</h2>
                    <p>${imageCount} ${imageCount === 1 ? 'upload' : 'uploads'}</p>
                    <p style="color:#999;font-size:12px;">${userData.email || ''}</p>
                    ${userData.isDeactivated ? '<p style="color:red;font-weight:bold;">DEACTIVATED</p>' : ''}
                </div>
            </div>
            ${adminControls}
            <div class="user-profile-gallery" id="userProfileGallery"></div>
        </div>
    `;

    document.body.appendChild(profileModal);
    document.body.style.overflow = 'hidden';

    // Display user's images
    const galleryEl = document.getElementById('userProfileGallery');
    if (imageCount === 0) {
        galleryEl.innerHTML = '<p class="empty-state">No images uploaded yet.</p>';
    } else {
        userImages.forEach((image) => {
            const imageCard = document.createElement('div');
            imageCard.className = 'user-profile-image-card';

            const img = document.createElement('img');
            img.src = image.url;
            img.alt = image.name;
            const originalIndex = uploadedImages.indexOf(image);
            img.addEventListener('click', () => {
                closeUserProfile();
                openImageViewPage(originalIndex);
            });

            imageCard.appendChild(img);
            galleryEl.appendChild(imageCard);
        });
    }
}

// Toggle user deactivation (admin only)
async function toggleUserDeactivation(userId, currentlyDeactivated) {
    if (!isAdmin) {
        showPopup('Only admin can do this!', 'error', 'Access Denied');
        return;
    }
    
    try {
        const { doc, updateDoc } = window.firebaseDBFunctions;
        await updateDoc(doc(window.firebaseDB, 'users', userId), {
            isDeactivated: !currentlyDeactivated
        });
        
        showPopup(currentlyDeactivated ? 'Account has been activated!' : 'Account has been deactivated!', 'success', currentlyDeactivated ? 'Activated' : 'Deactivated');
        closeUserProfile();
    } catch (error) {
        console.error('Error updating user:', error);
        showPopup('Could not update user.', 'error', 'Error');
    }
}

// Delete user account completely (admin only) - FIXED VERSION
// ========== LIKES CLEANUP HELPERS ==========
// Removes one user's likes from every image and recalculates the counter
// from likedBy.length so the number can never drift out of sync.
async function removeUserLikesEverywhere(userId) {
    const { doc, collection, getDocs, updateDoc } = window.firebaseDBFunctions;

    const allImagesSnapshot = await getDocs(collection(window.firebaseDB, 'images'));
    let imagesUpdated = 0;

    for (const imageDoc of allImagesSnapshot.docs) {
        const imageData = imageDoc.data();
        const likedBy = Array.isArray(imageData.likedBy) ? imageData.likedBy : [];

        if (!likedBy.includes(userId)) continue;

        const newLikedBy = likedBy.filter(id => id !== userId);
        await updateDoc(doc(window.firebaseDB, 'images', imageDoc.id), {
            likedBy: newLikedBy,
            likes: newLikedBy.length
        });
        imagesUpdated++;
    }

    console.log('Removed likes from', imagesUpdated, 'images for user', userId);
    return imagesUpdated;
}

// Runs automatically on every load. Removes likes belonging to accounts that
// no longer exist and repairs any counter that disagrees with likedBy.length.
// Silent - no popups, no buttons. Only writes when something is actually wrong.
async function autoCleanLikes() {
    // Reading the whole users collection on every page load does not scale:
    // at 500k users that is 500k reads per visit. Deletion already cleans the
    // database properly via removeUserLikesEverywhere, so here we only need to
    // make sure the counter agrees with the list. That costs nothing.
    for (const image of uploadedImages) {
        const likedBy = Array.isArray(image.likedBy) ? image.likedBy : [];
        image.likedBy = likedBy;
        image.likes = likedBy.length;
    }
}

async function deleteUserAccount(userId) {
    if (!isAdmin) {
        showPopup('Only admin can do this!', 'error', 'Access Denied');
        return;
    }
    
    const confirmed = await showConfirm('Are you sure you want to DELETE this account?\n\nThis will permanently delete the user profile and all their uploaded images.\n\nThis action cannot be undone!', 'Delete Account');
    
    if (!confirmed) return;
    
    try {
        const { doc, deleteDoc, collection, getDocs, query, where, updateDoc, arrayRemove } = window.firebaseDBFunctions;
        
        console.log('Admin deleting user:', userId);
        
        // 1. Delete all images uploaded by this user
        const imagesQuery = query(
            collection(window.firebaseDB, 'images'),
            where('uploadedBy', '==', userId)
        );
        const userImages = await getDocs(imagesQuery);
        
        for (const imageDoc of userImages.docs) {
            await deleteDoc(doc(window.firebaseDB, 'images', imageDoc.id));
        }
        console.log('Deleted', userImages.docs.length, 'images');
        
        // 2. Remove user's likes from ALL images (counter recalculated from likedBy)
        await removeUserLikesEverywhere(userId);
        
        // 3. Delete user document
        await deleteDoc(doc(window.firebaseDB, 'users', userId));
        console.log('Deleted user document');
        
        showPopup('Account deleted successfully!', 'success', 'Deleted');
        closeUserProfile();
        
        // Reload images
        await loadImagesFromFirestore();
        await loadAllUsers();
        
    } catch (error) {
        console.error('Error deleting user:', error);
        showPopup('Could not delete user: ' + error.message, 'error', 'Error');
    }
}

// Close user profile modal
function closeUserProfile() {
    const modal = document.getElementById('userProfileModal');
    if (modal) {
        modal.remove();
        document.body.style.overflow = 'auto';
    }
    // Show main gallery
    document.querySelector('.gallery-container').style.display = 'block';
    document.querySelector('.filter-section').style.display = 'block';
}

function closeLightbox() {
    if (lightbox) {
        lightbox.classList.remove('active');
    }
    document.body.style.overflow = 'auto';
    if (editContainer) {
        editContainer.style.display = 'none';
    }
}

if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
}
if (lightboxOverlay) {
    lightboxOverlay.addEventListener('click', closeLightbox);
}

if (editNameBtn) {
    editNameBtn.addEventListener('click', () => {
        const image = uploadedImages[currentImageIndex];
        editContainer.style.display = 'block';
        editNameInput.value = image.name;
        selectedEditCategory = image.category;
        categoryButtonsEdit.forEach(btn => {
            btn.classList.remove('selected');
            if (btn.dataset.category === image.category) {
                btn.classList.add('selected');
            }
        });
        editNameInput.focus();
    });
}

categoryButtonsEdit.forEach(button => {
    button.addEventListener('click', () => {
        categoryButtonsEdit.forEach(btn => btn.classList.remove('selected'));
        button.classList.add('selected');
        selectedEditCategory = button.dataset.category;
    });
});

if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
        const newName = editNameInput.value.trim();
        if (!newName) {
            showPopup('Please enter a name!', 'warning', 'Missing Name');
            return;
        }

        const image = uploadedImages[currentImageIndex];
        image.name = newName;

        // Update in Firestore
        if (image.id) {
            try {
                const { doc, updateDoc } = window.firebaseDBFunctions;
                await updateDoc(doc(window.firebaseDB, 'images', image.id), {
                    name: newName
                });
            } catch (error) {
                console.error('Error updating image:', error);
            }
        }

        lightboxTitle.textContent = newName;
        editContainer.style.display = 'none';
        displayImages();
    });
}

if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
        editContainer.style.display = 'none';
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (lightbox && lightbox.classList.contains('active')) {
            closeLightbox();
        }
        if (imageViewPage && imageViewPage.style.display !== 'none') {
            closeImageViewPage();
        }
    }
});

// ========== DISPLAY IMAGES ==========
function displayImages() {
    gallery.innerHTML = '';

    // Display uploaded images
    uploadedImages.forEach((image, index) => {
        const imageCard = document.createElement('div');
        imageCard.className = 'image-card';

        const img = document.createElement('img');
        img.src = image.url;
        img.alt = image.name;
        img.className = 'uploaded-image';
        img.addEventListener('click', () => openImageViewPage(index));
        img.style.cursor = 'pointer';

        const likeCount = document.createElement('div');
        likeCount.className = 'like-count';
        likeCount.textContent = image.likes || 0;
        likeCount.style.display = (image.likes && image.likes > 0) ? 'block' : 'none';

        const likeBtn = document.createElement('button');
        likeBtn.className = 'like-btn';
        const isLiked = currentUser && image.likedBy && image.likedBy.includes(currentUser.uid);
        if (isLiked) likeBtn.classList.add('liked');

        likeBtn.innerHTML = heartSVG();

        likeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!currentUser) {
                showPopup('You must be logged in to like images!', 'warning', 'Login Required');
                return;
            }
            toggleLike(index, likeBtn, likeCount);
        });

        // Show delete button for own images OR if admin
        if (currentUser && (image.uploadedBy === currentUser.uid || isAdmin)) {
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-btn';
            deleteBtn.innerHTML = '×';
            deleteBtn.addEventListener('click', async (e) => {
                e.stopPropagation();

                // Delete from Firestore
                if (image.id) {
                    try {
                        const { doc, deleteDoc } = window.firebaseDBFunctions;
                        await deleteDoc(doc(window.firebaseDB, 'images', image.id));
                    } catch (error) {
                        console.error('Error deleting from Firestore:', error);
                    }
                }

                // Delete from local array
                uploadedImages.splice(index, 1);
                displayImages();
            });
            imageCard.appendChild(deleteBtn);
        }

        imageCard.appendChild(img);
        imageCard.appendChild(likeCount);
        imageCard.appendChild(likeBtn);
        gallery.appendChild(imageCard);
    });

    // Add placeholders after images
    showPlaceholders();
}

async function toggleLike(imageIndex, likeBtn, likeCountElement) {
    const image = uploadedImages[imageIndex];
    if (!image.likedBy) image.likedBy = [];
    if (!image.likes) image.likes = 0;

    const userLikedIndex = image.likedBy.indexOf(currentUser.uid);
    if (userLikedIndex > -1) {
        // Unlike
        image.likedBy.splice(userLikedIndex, 1);
        image.likes--;
        likeBtn.classList.remove('liked');
    } else {
        // Like
        image.likedBy.push(currentUser.uid);
        image.likes++;
        likeBtn.classList.add('liked');
    }

    likeCountElement.textContent = image.likes;
    likeCountElement.style.display = image.likes > 0 ? 'block' : 'none';

    // Save to Firestore
    if (image.id) {
        try {
            const { doc, updateDoc } = window.firebaseDBFunctions;
            await updateDoc(doc(window.firebaseDB, 'images', image.id), {
                likes: image.likes,
                likedBy: image.likedBy
            });
        } catch (error) {
            console.error('Error updating likes:', error);
        }
    }
}

// How many columns the masonry layout is actually rendering right now.
// Read from the live computed style so it follows the CSS breakpoints
// instead of being guessed at in two places.
function getGalleryColumns() {
    const value = window.getComputedStyle(gallery).columnCount;
    const columns = parseInt(value, 10);
    // columnCount is 'auto' in a few browsers, which parses to NaN
    return Number.isNaN(columns) ? 4 : columns;
}

function showPlaceholders() {
    // A fixed 24 looked fine on a laptop and left a wide screen half empty.
    // Fill the viewport instead: columns across, enough rows to reach the
    // bottom plus one, so there is always something below the fold.
    const columns = getGalleryColumns();
    const cardHeight = 215; // 200px placeholder + 15px gap
    const rows = Math.max(4, Math.ceil(window.innerHeight / cardHeight) + 1);
    const minCards = columns * rows;

    // Count what is actually on screen rather than uploadedImages.length,
    // so this is also correct while a filter or a search is active.
    const existing = gallery.querySelectorAll('.image-card:not(.is-placeholder)').length;
    const placeholdersNeeded = Math.max(0, minCards - existing);

    for (let i = 0; i < placeholdersNeeded; i++) {
        const imageCard = document.createElement('div');
        imageCard.className = 'image-card is-placeholder';
        const placeholder = document.createElement('div');
        placeholder.className = 'image-placeholder';
        placeholder.style.cursor = 'pointer';
        placeholder.addEventListener('click', () => {
            if (!currentUser) {
                showPopup('You must be logged in to upload images!');
                return;
            }
            fileInput.click();
        });
        imageCard.appendChild(placeholder);
        gallery.appendChild(imageCard);
    }
}

// Resizing changes the column count, so the number of filler cards has to
// change with it. Only the placeholders are touched - rebuilding the real
// cards here would wipe out an active filter or search.
let placeholderResizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(placeholderResizeTimer);
    placeholderResizeTimer = setTimeout(() => {
        if (!gallery || gallery.offsetParent === null) return;
        gallery.querySelectorAll('.image-card.is-placeholder').forEach(el => el.remove());
        showPlaceholders();
    }, 200);
});

// ========== FILTER & SEARCH ==========
const filterButtons = document.querySelectorAll('.filter-btn');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');

// Create search dropdown
const searchDropdown = document.createElement('div');
searchDropdown.className = 'search-results-dropdown';
searchDropdown.id = 'searchDropdown';
document.querySelector('.search-bar').appendChild(searchDropdown);

// All users cache for search
let allUsers = [];

// Load all users for search
async function loadAllUsers() {
    try {
        const { collection, getDocs } = window.firebaseDBFunctions;
        const querySnapshot = await getDocs(collection(window.firebaseDB, 'users'));
        allUsers = [];
        querySnapshot.forEach(doc => {
            allUsers.push({ id: doc.id, ...doc.data() });
        });
        console.log('Loaded', allUsers.length, 'users for search');
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

// Live search as user types
searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.trim().toLowerCase();
    
    if (searchTerm.length < 1) {
        searchDropdown.classList.remove('active');
        return;
    }
    
    // Search users
    const matchingUsers = allUsers.filter(user => 
        (user.firstName && user.firstName.toLowerCase().includes(searchTerm)) ||
        (user.lastName && user.lastName.toLowerCase().includes(searchTerm)) ||
        (user.email && user.email.toLowerCase().includes(searchTerm)) ||
        (`${user.firstName} ${user.lastName}`.toLowerCase().includes(searchTerm))
    );
    
    // Search images
    const matchingImages = uploadedImages.filter(img =>
        img.name.toLowerCase().includes(searchTerm) ||
        img.category.toLowerCase().includes(searchTerm)
    );
    
    // Build dropdown content
    let dropdownHTML = '';
    
    if (matchingUsers.length > 0) {
        dropdownHTML += '<div class="search-section-title">Users</div>';
        matchingUsers.slice(0, 5).forEach(user => {
            dropdownHTML += `
                <div class="search-result-item" onclick="openUserProfileFromSearch('${user.id}')">
                    <img src="${user.avatar || ''}" alt="${user.firstName}" class="search-result-avatar">
                    <div class="search-result-info">
                        <div class="search-result-name">${user.firstName} ${user.lastName}</div>
                        <div class="search-result-email">${user.email}</div>
                    </div>
                </div>
            `;
        });
    }
    
    if (matchingImages.length > 0) {
        dropdownHTML += '<div class="search-section-title">Images</div>';
        matchingImages.slice(0, 5).forEach((img, idx) => {
            const originalIndex = uploadedImages.indexOf(img);
            dropdownHTML += `
                <div class="search-result-item" onclick="openImageViewPage(${originalIndex}); closeSearchDropdown();">
                    <img src="${img.url}" alt="${img.name}" class="search-result-avatar" style="border-radius:8px;">
                    <div class="search-result-info">
                        <div class="search-result-name">${img.name}</div>
                        <div class="search-result-email">${img.category}</div>
                    </div>
                </div>
            `;
        });
    }
    
    if (matchingUsers.length === 0 && matchingImages.length === 0) {
        dropdownHTML = '<div class="search-result-item"><div class="search-result-info"><div class="search-result-name" style="color:#999;">No results found</div></div></div>';
    }
    
    searchDropdown.innerHTML = dropdownHTML;
    searchDropdown.classList.add('active');
});

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-bar')) {
        searchDropdown.classList.remove('active');
    }
});

// Close search dropdown
function closeSearchDropdown() {
    searchDropdown.classList.remove('active');
    searchInput.value = '';
}

// Open user profile from search
async function openUserProfileFromSearch(userId) {
    closeSearchDropdown();
    
    if (!currentUser) {
        showPopup('You must be logged in to view profiles.', 'warning', 'Login Required');
        return;
    }
    
    try {
        const { doc, getDoc } = window.firebaseDBFunctions;
        const userDoc = await getDoc(doc(window.firebaseDB, 'users', userId));
        
        if (userDoc.exists()) {
            const userData = userDoc.data();
            
            // Check if profile is private
            if (userData.isPrivate && userId !== currentUser.uid && !isAdmin) {
                showPopup('This profile is private.', 'warning', 'Private Profile');
                return;
            }
            
            showUserProfile(userId, userData);
        }
    } catch (error) {
        console.error('Error opening profile:', error);
    }
}

// Make functions global
window.openUserProfileFromSearch = openUserProfileFromSearch;
window.closeSearchDropdown = closeSearchDropdown;

filterButtons.forEach(button => {
    button.addEventListener('click', () => {
        filterButtons.forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
        filterImages(button.textContent);
        searchInput.value = '';
    });
});

function filterImages(category) {
    gallery.innerHTML = '';
    if (category === 'All') {
        displayImages();
    } else {
        const filtered = uploadedImages.filter(img => img.category === category);
        if (filtered.length === 0) {
            // An empty category just shows an empty gallery - the active filter
            // button already tells the user what they are looking at.
        } else {
            filtered.forEach(image => {
                const imageCard = document.createElement('div');
                imageCard.className = 'image-card';
                const img = document.createElement('img');
                img.src = image.url;
                img.alt = image.name;
                img.className = 'uploaded-image';
                const originalIndex = uploadedImages.indexOf(image);
                img.addEventListener('click', () => openImageViewPage(originalIndex));
                img.style.cursor = 'pointer';

                // Like count
                const likeCount = document.createElement('div');
                likeCount.className = 'like-count';
                likeCount.textContent = image.likes || 0;
                likeCount.style.display = (image.likes && image.likes > 0) ? 'block' : 'none';

                // Like button
                const likeBtn = document.createElement('button');
                likeBtn.className = 'like-btn';
                const isLiked = currentUser && image.likedBy && image.likedBy.includes(currentUser.uid);
                if (isLiked) likeBtn.classList.add('liked');

                likeBtn.innerHTML = heartSVG();

                likeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (!currentUser) {
                        showPopup('You must be logged in to like images!', 'warning', 'Login Required');
                        return;
                    }
                    toggleLike(originalIndex, likeBtn, likeCount);
                });

                if (currentUser && (image.uploadedBy === currentUser.uid || isAdmin)) {
                    const deleteBtn = document.createElement('button');
                    deleteBtn.className = 'delete-btn';
                    deleteBtn.innerHTML = '×';
                    deleteBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        if (image.id) {
                            try {
                                const { doc, deleteDoc } = window.firebaseDBFunctions;
                                await deleteDoc(doc(window.firebaseDB, 'images', image.id));
                            } catch (error) {
                                console.error('Error deleting:', error);
                            }
                        }
                        uploadedImages.splice(originalIndex, 1);
                        filterImages(category);
                    });
                    imageCard.appendChild(deleteBtn);
                }

                imageCard.appendChild(img);
                imageCard.appendChild(likeCount);
                imageCard.appendChild(likeBtn);
                gallery.appendChild(imageCard);
            });
        }

        // Keep the grid looking the same whether a category has 0 images or 20
        showPlaceholders();
    }
}

searchBtn.addEventListener('click', performSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch();
});

function performSearch() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    if (!searchTerm) {
        displayImages();
        filterButtons.forEach(btn => btn.classList.remove('active'));
        filterButtons[0].classList.add('active');
        return;
    }
    gallery.innerHTML = '';
    const searchResults = uploadedImages.filter(img =>
        img.name.toLowerCase().includes(searchTerm) ||
        img.category.toLowerCase().includes(searchTerm)
    );
    if (searchResults.length === 0) {
        // Search needs an answer, otherwise it just looks broken.
        // column-span (via .empty-state) keeps it on one line in the masonry
        // layout - grid-column does nothing here and split the text in two.
        const noResults = document.createElement('p');
        noResults.className = 'empty-state';
        noResults.textContent = `Nothing matched "${searchInput.value}".`;
        gallery.appendChild(noResults);
    } else {
        searchResults.forEach(image => {
            const imageCard = document.createElement('div');
            imageCard.className = 'image-card';
            const img = document.createElement('img');
            img.src = image.url;
            img.alt = image.name;
            img.className = 'uploaded-image';
            const originalIndex = uploadedImages.indexOf(image);
            img.addEventListener('click', () => openImageViewPage(originalIndex));
            img.style.cursor = 'pointer';

            // Like count
            const likeCount = document.createElement('div');
            likeCount.className = 'like-count';
            likeCount.textContent = image.likes || 0;
            likeCount.style.display = (image.likes && image.likes > 0) ? 'block' : 'none';

            // Like button
            const likeBtn = document.createElement('button');
            likeBtn.className = 'like-btn';
            const isLiked = currentUser && image.likedBy && image.likedBy.includes(currentUser.uid);
            if (isLiked) likeBtn.classList.add('liked');

            likeBtn.innerHTML = heartSVG();

            likeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!currentUser) {
                    showPopup('You must be logged in to like images!', 'warning', 'Login Required');
                    return;
                }
                toggleLike(originalIndex, likeBtn, likeCount);
            });

            if (currentUser && (image.uploadedBy === currentUser.uid || isAdmin)) {
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'delete-btn';
                deleteBtn.innerHTML = '×';
                deleteBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    if (image.id) {
                        try {
                            const { doc, deleteDoc } = window.firebaseDBFunctions;
                            await deleteDoc(doc(window.firebaseDB, 'images', image.id));
                        } catch (error) {
                            console.error('Error deleting:', error);
                        }
                    }
                    uploadedImages.splice(originalIndex, 1);
                    performSearch();
                });
                imageCard.appendChild(deleteBtn);
            }

            imageCard.appendChild(img);
            imageCard.appendChild(likeCount);
            imageCard.appendChild(likeBtn);
            gallery.appendChild(imageCard);
        });
    }
}

// ========== AUTHENTICATION ==========
const authModal = document.getElementById('authModal');
const authClose = document.getElementById('authClose');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const forgotPasswordForm = document.getElementById('forgotPasswordForm');

function initLoginButton() {
    const loginBtn = document.querySelector('.btn-secondary');
    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            authModal.classList.add('active');
            showLoginForm();
        });
    }
}

document.addEventListener('DOMContentLoaded', initLoginButton);
initLoginButton();

const loginFormElement = document.getElementById('loginFormElement');
const registerFormElement = document.getElementById('registerFormElement');
const forgotPasswordFormElement = document.getElementById('forgotPasswordFormElement');
const showRegisterLink = document.getElementById('showRegister');
const showLoginLink = document.getElementById('showLogin');
const showForgotPasswordLink = document.getElementById('showForgotPassword');
const backToLoginLink = document.getElementById('backToLogin');
const avatarUpload = document.getElementById('avatarUpload');
const avatarPreview = document.getElementById('avatarPreview');
let avatarDataURL = null;

avatarUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
            avatarDataURL = e.target.result;
            avatarPreview.innerHTML = `<img src="${avatarDataURL}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
        };
        reader.readAsDataURL(file);
    }
});

authClose.addEventListener('click', () => authModal.classList.remove('active'));
document.querySelector('.auth-overlay').addEventListener('click', () => authModal.classList.remove('active'));

function showLoginForm() {
    if (loginForm && registerForm && forgotPasswordForm) {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        forgotPasswordForm.style.display = 'none';
    }
}

function showRegisterForm() {
    if (loginForm && registerForm && forgotPasswordForm) {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
        forgotPasswordForm.style.display = 'none';
    }
}

function showForgotPasswordFormFunc() {
    if (loginForm && registerForm && forgotPasswordForm) {
        loginForm.style.display = 'none';
        registerForm.style.display = 'none';
        forgotPasswordForm.style.display = 'block';
    }
}

showRegisterLink.addEventListener('click', (e) => { e.preventDefault(); showRegisterForm(); });
showLoginLink.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });
showForgotPasswordLink.addEventListener('click', (e) => { e.preventDefault(); showForgotPasswordFormFunc(); });
backToLoginLink.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });

function validatePassword(password) {
    return password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password);
}

// REGISTER
registerFormElement.addEventListener('submit', async (e) => {
    e.preventDefault();
    const firstName = document.getElementById('registerFirstName').value.trim();
    const lastName = document.getElementById('registerLastName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const passwordConfirm = document.getElementById('registerPasswordConfirm').value;

    if (password !== passwordConfirm) {
        showPopup('Passwords do not match!', 'error', 'Password Error');
        return;
    }
    if (!validatePassword(password)) {
        showPopup('Password must contain at least 8 characters, 1 uppercase letter and 1 number', 'warning', 'Invalid Password');
        return;
    }
    if (!avatarDataURL) {
        showPopup('Please choose a profile picture!', 'warning', 'Missing Photo');
        return;
    }

    try {
        const { createUserWithEmailAndPassword, sendEmailVerification } = window.firebaseAuthFunctions;
        const { doc, setDoc } = window.firebaseDBFunctions;
        const userCredential = await createUserWithEmailAndPassword(window.firebaseAuth, email, password);
        const user = userCredential.user;

        await setDoc(doc(window.firebaseDB, 'users', user.uid), {
            firstName, lastName, email,
            avatar: avatarDataURL,
            createdAt: new Date(),
            likedImages: [],
            uploadedImages: [],
            isPrivate: false
        });

        // Send verification email
        try {
            await sendEmailVerification(user);
            console.log('Verification email sent successfully to:', email);
            showPopup('A verification email has been sent to your email.', 'success', 'Welcome to PicUp!');
        } catch (emailError) {
            console.error('Could not send verification email:', emailError.code, emailError.message);
            showPopup('Your account has been created successfully!', 'success', 'Welcome to PicUp!');
        }

        registerFormElement.reset();
        avatarPreview.innerHTML = '<div class="avatar-placeholder">Choose an image</div>';
        avatarDataURL = null;
        
        // Close auth modal completely - user is now logged in
        authModal.classList.remove('active');
        
        // Reload to show logged-in state
        setTimeout(() => location.reload(), 1500);
    } catch (error) {
        if (error.code === 'auth/email-already-in-use') {
            showPopup('This email is already in use.', 'error', 'Email Taken');
        } else if (error.code === 'auth/invalid-email') {
            showPopup('Please enter a valid email address.', 'error', 'Invalid Email');
        } else if (error.code === 'auth/weak-password') {
            showPopup('Password is too weak.', 'error', 'Weak Password');
        } else {
            showPopup('Something went wrong: ' + error.message, 'error', 'Error');
        }
    }
});

// LOGIN
loginFormElement.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
        const { signInWithEmailAndPassword } = window.firebaseAuthFunctions;
        await signInWithEmailAndPassword(window.firebaseAuth, email, password);
        authModal.classList.remove('active');
        location.reload();
    } catch (error) {
        if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
            showPopup('Wrong email or password.', 'error', 'Login Failed');
        } else {
            showPopup('Login failed: ' + error.message, 'error', 'Login Failed');
        }
    }
});

// FORGOT PASSWORD
forgotPasswordFormElement.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim();
    try {
        const { sendPasswordResetEmail } = window.firebaseAuthFunctions;
        await sendPasswordResetEmail(window.firebaseAuth, email);
        showPopup('A password reset link has been sent to:\n' + email, 'success', 'Email Sent');
        showLoginForm();
    } catch (error) {
        showPopup('Something went wrong: ' + error.message, 'error', 'Error');
    }
});

// ========== FIREBASE INITIALIZATION ==========
// Wait for Firebase to be ready, then load images
function initializeApp() {
    console.log('Initializing app...');
    
    // Check if Firebase is ready
    const checkFirebase = setInterval(() => {
        if (window.firebaseAuth && window.firebaseDB && window.firebaseAuthFunctions) {
            clearInterval(checkFirebase);
            console.log('Firebase is ready!');

            // Set up auth state listener
            const { onAuthStateChanged } = window.firebaseAuthFunctions;

            onAuthStateChanged(window.firebaseAuth, async (user) => {
                console.log('Auth state changed:', user ? user.uid : 'Not logged in');
                
                if (user) {
                    currentUser = user;
                    
                    // Check if user is admin
                    isAdmin = (user.email === ADMIN_EMAIL);
                    console.log('Is admin:', isAdmin);
                    
                    const { doc, getDoc } = window.firebaseDBFunctions;
                    const userDoc = await getDoc(doc(window.firebaseDB, 'users', user.uid));
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        
                        // Check if account is deactivated
                        if (userData.isDeactivated && !isAdmin) {
                            showPopup('Your account has been deactivated.\n\nFor further information, please contact:\nHasso.mezhiev@gmail.com', 'error', 'Account Deactivated');
                            const { signOut } = window.firebaseAuthFunctions;
                            await signOut(window.firebaseAuth);
                            return;
                        }
                        
                        const navButtons = document.querySelector('.nav-buttons');
                        navButtons.innerHTML = `
                            <button class="btn-primary">Upload</button>
                            <button class="btn-logout-nav" id="logoutBtnNav">Log out</button>
                            <img src="${userData.avatar}" alt="Profile" class="user-avatar" id="userAvatar" style="width:40px;height:40px;border-radius:50%;cursor:pointer;object-fit:cover">
                        `;

                        // Add logout functionality to nav button
                        document.getElementById('logoutBtnNav').addEventListener('click', async () => {
                            const { signOut } = window.firebaseAuthFunctions;
                            await signOut(window.firebaseAuth);
                            location.reload();
                        });

                        document.querySelector('.btn-primary').addEventListener('click', () => {
                            if (!currentUser) {
                                showPopup('You must be logged in to upload images!');
                                return;
                            }
                            fileInput.click();
                        });

                        document.getElementById('userAvatar').addEventListener('click', () => {
                            showProfilePage();
                        });
                    }
                } else {
                    currentUser = null;
                    isAdmin = false;
                    const navButtons = document.querySelector('.nav-buttons');
                    navButtons.innerHTML = `
                        <button class="btn-signup">Sign Up</button>
                        <button class="btn-login">Login</button>
                    `;

                    // Add sign up button functionality
                    const signupBtn = document.querySelector('.btn-signup');
                    if (signupBtn) {
                        signupBtn.addEventListener('click', () => {
                            authModal.classList.add('active');
                            showRegisterForm();
                        });
                    }

                    // Add login button functionality
                    const loginBtn = document.querySelector('.btn-login');
                    if (loginBtn) {
                        loginBtn.addEventListener('click', () => {
                            authModal.classList.add('active');
                            showLoginForm();
                        });
                    }
                }

                // Load images for everyone (logged in or not)
                await loadImagesFromFirestore();
                
                // Load users for search
                await loadAllUsers();
                
                // If on profile page, refresh the galleries now that images are loaded
                if (profilePage && profilePage.style.display !== 'none') {
                    displayUploadedImages();
                    displayLikedImages();
                }
                
                // Restore page state AFTER images are loaded
                if (currentUser) {
                    const savedPage = localStorage.getItem('currentPage');
                    if (savedPage === 'profile') {
                        showProfilePage();
                    }
                }
            });
        }
    }, 100);

    // Fallback: Show placeholders after 3 seconds if Firebase takes too long
    setTimeout(() => {
        if (gallery && gallery.innerHTML === '') {
            console.log('Fallback: showing placeholders');
            displayImages();
            hideLoadingOverlay();
        }
    }, 3000);
}

// Start the app
initializeApp();

// ========== PROFILE PAGE ==========
const profilePage = document.getElementById('profilePage');
const mainContent = document.querySelector('.gallery-container');
const filterSection = document.querySelector('.filter-section');
const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const uploadedGallery = document.getElementById('uploadedGallery');
const likedGallery = document.getElementById('likedGallery');
const tabButtons = document.querySelectorAll('.tab-btn');

function showProfilePage() {
    mainContent.style.display = 'none';
    filterSection.style.display = 'none';
    if (imageViewPage) imageViewPage.style.display = 'none';
    profilePage.style.display = 'block';
    loadProfileData();
    localStorage.setItem('currentPage', 'profile');
    
    // Ensure galleries are refreshed after a short delay (in case images are still loading)
    setTimeout(() => {
        if (currentUser) {
            displayUploadedImages();
            displayLikedImages();
        }
    }, 500);
}

// Handle privacy toggle with buttons
const publicBtn = document.querySelector('.public-btn');
const privateBtn = document.querySelector('.private-btn');

if (publicBtn && privateBtn) {
    publicBtn.addEventListener('click', async () => {
        if (!currentUser) return;

        publicBtn.classList.add('active');
        privateBtn.classList.remove('active');

        try {
            const { doc, updateDoc } = window.firebaseDBFunctions;
            await updateDoc(doc(window.firebaseDB, 'users', currentUser.uid), {
                isPrivate: false
            });
            // Reload images
            await loadImagesFromFirestore();
        } catch (error) {
            console.error('Could not update privacy:', error);
        }
    });

    privateBtn.addEventListener('click', async () => {
        if (!currentUser) return;

        privateBtn.classList.add('active');
        publicBtn.classList.remove('active');

        try {
            const { doc, updateDoc } = window.firebaseDBFunctions;
            await updateDoc(doc(window.firebaseDB, 'users', currentUser.uid), {
                isPrivate: true
            });
            // Reload images
            await loadImagesFromFirestore();
        } catch (error) {
            console.error('Could not update privacy:', error);
        }
    });
}

function showMainPage() {
    mainContent.style.display = 'block';
    filterSection.style.display = 'block';
    profilePage.style.display = 'none';
    if (imageViewPage) imageViewPage.style.display = 'none';
    localStorage.setItem('currentPage', 'main');
}

// Load profile data
async function loadProfileData() {
    if (!currentUser) return;

    const { doc, getDoc } = window.firebaseDBFunctions;
    const userDoc = await getDoc(doc(window.firebaseDB, 'users', currentUser.uid));
    if (userDoc.exists()) {
        const userData = userDoc.data();
        profileAvatar.src = userData.avatar;
        
        // Show admin badge next to name if admin
        if (isAdmin) {
            profileName.innerHTML = `${escapeHTML(userData.firstName)} ${escapeHTML(userData.lastName)} <span class="admin-badge-small">ADMIN</span>`;
        } else {
            profileName.textContent = `${userData.firstName} ${userData.lastName}`;
        }
        
        profileEmail.textContent = userData.email;

        // Set privacy buttons
        if (userData.isPrivate) {
            publicBtn.classList.remove('active');
            privateBtn.classList.add('active');
        } else {
            publicBtn.classList.add('active');
            privateBtn.classList.remove('active');
        }

        displayUploadedImages();
        displayLikedImages();
        
        // Add delete account button if not admin
        if (!isAdmin) {
            addDeleteAccountButton();
        }
    }
}

// Add delete account button to profile (next to name)
function addDeleteAccountButton() {
    // Check if button already exists
    if (document.getElementById('deleteAccountBtn')) return;
    
    const profileDetails = document.querySelector('.profile-details');
    if (!profileDetails) return;
    
    const deleteSection = document.createElement('div');
    deleteSection.className = 'delete-account-section';
    deleteSection.innerHTML = `
        <button class="btn-delete-account" id="deleteAccountBtn">Delete Account</button>
    `;
    
    profileDetails.appendChild(deleteSection);
    
    // Add click event
    document.getElementById('deleteAccountBtn').addEventListener('click', confirmDeleteAccount);
}

// Confirm delete account
async function confirmDeleteAccount() {
    const confirmed = await showConfirm('Are you sure you want to delete your account?\n\nThis will permanently delete your profile and all your uploaded images.\n\nThis action cannot be undone!', 'Delete Account');
    
    if (confirmed) {
        deleteAccount();
    }
}

// Delete account and all user data - FIXED VERSION
async function deleteAccount() {
    if (!currentUser) return;
    
    try {
        const { doc, deleteDoc, collection, getDocs, query, where, updateDoc, arrayRemove } = window.firebaseDBFunctions;
        
        console.log('Deleting account for user:', currentUser.uid);
        
        // 1. Delete all images uploaded by this user
        const imagesQuery = query(
            collection(window.firebaseDB, 'images'),
            where('uploadedBy', '==', currentUser.uid)
        );
        const userImages = await getDocs(imagesQuery);
        
        for (const imageDoc of userImages.docs) {
            await deleteDoc(doc(window.firebaseDB, 'images', imageDoc.id));
        }
        console.log('Deleted', userImages.docs.length, 'images');
        
        // 2. Remove user's likes from ALL images (counter recalculated from likedBy)
        await removeUserLikesEverywhere(currentUser.uid);
        
        // 3. Delete user document
        await deleteDoc(doc(window.firebaseDB, 'users', currentUser.uid));
        console.log('Deleted user document');
        
        // 4. Delete Firebase Auth account
        await currentUser.delete();
        console.log('Deleted auth account');
        
        showPopup('Your account has been deleted successfully.', 'success', 'Account Deleted');
        
        // Redirect to home after a short delay
        setTimeout(() => location.reload(), 2000);
        
    } catch (error) {
        console.error('Error deleting account:', error);
        
        if (error.code === 'auth/requires-recent-login') {
            showPopup('For security reasons, please log out and log in again before deleting your account.', 'warning', 'Re-login Required');
        } else {
            showPopup('Error deleting account: ' + error.message, 'error', 'Error');
        }
    }
}

// Show uploaded images - ONLY images uploaded by current user
function displayUploadedImages() {
    uploadedGallery.innerHTML = '';

    // Filter to show ONLY images uploaded by the current user
    const userImages = uploadedImages.filter(img => img.uploadedBy === currentUser.uid);

    if (userImages.length === 0) {
        uploadedGallery.innerHTML = '<p class="empty-state">No images uploaded yet.</p>';
        return;
    }

    userImages.forEach((image) => {
        const imageCard = document.createElement('div');
        imageCard.className = 'image-card';

        const img = document.createElement('img');
        img.src = image.url;
        img.alt = image.name;
        img.className = 'uploaded-image';
        const originalIndex = uploadedImages.indexOf(image);
        img.addEventListener('click', () => {
            profilePage.style.display = 'none';
            openImageViewPage(originalIndex);
        });
        img.style.cursor = 'pointer';

        imageCard.appendChild(img);
        uploadedGallery.appendChild(imageCard);
    });
}

// Show liked images - ONLY images that user has liked
function displayLikedImages() {
    likedGallery.innerHTML = '';

    // Filter to show ONLY images the user has liked
    const likedImages = uploadedImages.filter(img =>
        img.likedBy && img.likedBy.includes(currentUser.uid)
    );

    if (likedImages.length === 0) {
        likedGallery.innerHTML = '<p class="empty-state">No liked images yet.</p>';
        return;
    }

    likedImages.forEach((image) => {
        const imageCard = document.createElement('div');
        imageCard.className = 'image-card';

        const img = document.createElement('img');
        img.src = image.url;
        img.alt = image.name;
        img.className = 'uploaded-image';
        const originalIndex = uploadedImages.indexOf(image);
        img.addEventListener('click', () => {
            profilePage.style.display = 'none';
            openImageViewPage(originalIndex);
        });
        img.style.cursor = 'pointer';

        imageCard.appendChild(img);
        likedGallery.appendChild(imageCard);
    });
}

// Tab functionality
tabButtons.forEach(button => {
    button.addEventListener('click', () => {
        const tab = button.dataset.tab;

        tabButtons.forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');

        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });

        if (tab === 'uploaded') {
            document.getElementById('uploadedTab').classList.add('active');
        } else {
            document.getElementById('likedTab').classList.add('active');
        }
    });
});

// Click PicUp logo to go to main page
const logoElement = document.querySelector('.logo');
if (logoElement) {
    logoElement.addEventListener('click', () => {
        showMainPage();
    });
    logoElement.style.cursor = 'pointer';
}

// Make functions globally available
window.viewUserProfile = viewUserProfile;
window.closeUserProfile = closeUserProfile;
window.toggleUserDeactivation = toggleUserDeactivation;
window.deleteUserAccount = deleteUserAccount;
