import React, { useState, useEffect } from 'react';
import './Blogs.css';
import { db, storage } from '../../firebase';
import { collection, onSnapshot, query, orderBy, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Plus, Trash2, Image as ImageIcon, Loader2, BookOpen, Edit2, PlusCircle, X } from 'lucide-react';

const emptySection = () => ({ subHeading: '', passage: '', sideImageFile: null, sideImageUrl: '' });

const Blogs = () => {
    const [blogs, setBlogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [newBlog, setNewBlog] = useState({
        title: '',
        content: '',       // kept for backward compat
        imageFile: null,
        imageUrl: '',
        sections: [emptySection()],
        metaTitle: '',
        metaDescription: '',
        metaKeywords: ''
    });

    useEffect(() => {
        const q = query(collection(db, 'blogs'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            setBlogs(data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
            setLoading(false);

            // Auto-Migration: Generate slugs for old blogs
            data.forEach(async (blog) => {
                if (blog.title && !blog.slug) {
                    const slug = blog.title.toLowerCase().trim()
                        .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
                    try { await updateDoc(doc(db, 'blogs', blog.id), { slug }); }
                    catch (err) { console.error("Migration error:", err); }
                }
            });
        });
        return () => unsubscribe();
    }, []);

    /* ── Section helpers ── */
    const updateSection = (idx, field, value) => {
        const secs = [...newBlog.sections];
        secs[idx] = { ...secs[idx], [field]: value };
        setNewBlog({ ...newBlog, sections: secs });
    };

    const addSection = () => setNewBlog({ ...newBlog, sections: [...newBlog.sections, emptySection()] });

    const removeSection = (idx) => {
        const secs = newBlog.sections.filter((_, i) => i !== idx);
        setNewBlog({ ...newBlog, sections: secs.length ? secs : [emptySection()] });
    };

    /* ── Cover image ── */
    const handleImageChange = (e) => {
        if (e.target.files[0]) setNewBlog({ ...newBlog, imageFile: e.target.files[0] });
    };

    /* ── Edit ── */
    const handleEdit = (blog) => {
        setNewBlog({
            title: blog.title,
            content: blog.content || '',
            imageUrl: blog.imageUrl,
            imageFile: null,
            sections: blog.sections?.length
                ? blog.sections.map(s => ({ ...s, sideImageFile: null }))
                : [emptySection()],
            metaTitle: blog.metaTitle || '',
            metaDescription: blog.metaDescription || '',
            metaKeywords: blog.metaKeywords || ''
        });
        setEditingId(blog.id);
        setIsEditing(true);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    /* ── Save ── */
    const handleSave = async (e) => {
        e.preventDefault();
        setUploading(true);
        try {
            const slug = newBlog.title.toLowerCase().trim()
                .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');

            // Upload cover image
            let finalImageUrl = newBlog.imageUrl;
            if (newBlog.imageFile) {
                const storRef = ref(storage, `blogs/${Date.now()}_${newBlog.imageFile.name}`);
                const snap = await uploadBytes(storRef, newBlog.imageFile);
                finalImageUrl = await getDownloadURL(snap.ref);
            }

            // Upload section side images
            const processedSections = await Promise.all(
                newBlog.sections.map(async (sec) => {
                    let sideImageUrl = sec.sideImageUrl || '';
                    if (sec.sideImageFile) {
                        const storRef = ref(storage, `blogs/sections/${Date.now()}_${sec.sideImageFile.name}`);
                        const snap = await uploadBytes(storRef, sec.sideImageFile);
                        sideImageUrl = await getDownloadURL(snap.ref);
                    }
                    return { subHeading: sec.subHeading, passage: sec.passage, sideImageUrl };
                })
            );

            const payload = {
                title: newBlog.title,
                slug,
                content: newBlog.content,        // legacy field
                imageUrl: finalImageUrl,
                sections: processedSections,
                metaTitle: newBlog.metaTitle,
                metaDescription: newBlog.metaDescription,
                metaKeywords: newBlog.metaKeywords,
                updatedAt: new Date().toISOString()
            };

            if (isEditing) {
                await updateDoc(doc(db, 'blogs', editingId), payload);
            } else {
                if (!newBlog.imageFile) { alert("Please select a cover image."); setUploading(false); return; }
                await addDoc(collection(db, 'blogs'), { ...payload, createdAt: new Date().toISOString(), status: 'published' });
            }

            setNewBlog({ title: '', content: '', imageFile: null, imageUrl: '', sections: [emptySection()], metaTitle: '', metaDescription: '', metaKeywords: '' });
            setShowForm(false); setIsEditing(false); setEditingId(null);
        } catch (err) {
            console.error(err);
            alert("Failed to save blog.");
        } finally { setUploading(false); }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Delete this blog?")) {
            try { await deleteDoc(doc(db, 'blogs', id)); }
            catch (err) { console.error(err); }
        }
    };

    return (
        <div className="blogs-page">
            <div className="page-header">
                <div className="header-info">
                    <h1>Blog Management</h1>
                    <p>Create rich articles with sub‑headings, passages & side images.</p>
                </div>
                <button
                    className={`add-blog-btn ${showForm ? 'cancel' : ''}`}
                    onClick={() => {
                        setShowForm(!showForm);
                        if (showForm) { setIsEditing(false); setEditingId(null); setNewBlog({ title: '', content: '', imageFile: null, imageUrl: '', sections: [emptySection()], metaTitle: '', metaDescription: '', metaKeywords: '' }); }
                    }}
                    disabled={uploading}
                >
                    {showForm ? 'Cancel' : <><Plus size={18} /> Compose New Blog</>}
                </button>
            </div>

            {showForm && (
                <div className="admin-card blog-form-card">
                    <form onSubmit={handleSave} className="blog-form">
                        <h2 className="form-title">{isEditing ? 'Edit Blog Post' : 'Create New Post'}</h2>

                        {/* Title */}
                        <div className="form-group">
                            <label>Main Title (Headline)</label>
                            <input
                                placeholder="Enter a catchy headline..."
                                value={newBlog.title}
                                onChange={e => setNewBlog({ ...newBlog, title: e.target.value })}
                                required
                            />
                        </div>
                        
                        {/* SEO Section */}
                        <div className="form-section-divider">SEO Optimization</div>
                        <div className="seo-form-grid">
                            <div className="form-group">
                                <label>Meta Title (Browser Tab Title)</label>
                                <input
                                    placeholder="Enter SEO title..."
                                    value={newBlog.metaTitle}
                                    onChange={e => setNewBlog({ ...newBlog, metaTitle: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>Meta Description</label>
                                <textarea
                                    placeholder="Short summary for search results..."
                                    value={newBlog.metaDescription}
                                    onChange={e => setNewBlog({ ...newBlog, metaDescription: e.target.value })}
                                    rows={2}
                                />
                            </div>
                            <div className="form-group">
                                <label>Keywords (Comma separated)</label>
                                <input
                                    placeholder="pg, bangalore, shared living, stayzen..."
                                    value={newBlog.metaKeywords}
                                    onChange={e => setNewBlog({ ...newBlog, metaKeywords: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="form-section-divider">Article Content</div>

                        {/* Cover Image */}
                        <div className="form-group">
                            <label>Cover Image {isEditing && '(Leave empty to keep current)'}</label>
                            <div className="file-input-wrapper">
                                <input type="file" id="blog-image" accept="image/*" onChange={handleImageChange} required={!isEditing} />
                                <label htmlFor="blog-image" className="file-label">
                                    <ImageIcon size={20} />
                                    {newBlog.imageFile ? newBlog.imageFile.name : (isEditing ? 'Change cover...' : 'Choose cover image...')}
                                </label>
                            </div>
                            {isEditing && !newBlog.imageFile && newBlog.imageUrl && (
                                <div className="current-img-preview">
                                    <img src={newBlog.imageUrl} alt="Current" />
                                    <span>Current cover</span>
                                </div>
                            )}
                        </div>

                        {/* Sections */}
                        <div className="form-group">
                            <label style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px', display: 'block' }}>
                                Blog Sections
                            </label>
                            {newBlog.sections.map((sec, idx) => (
                                <div key={idx} className="blog-section-block">
                                    <div className="section-block-header">
                                        <span>Section {idx + 1}</span>
                                        {newBlog.sections.length > 1 && (
                                            <button type="button" className="remove-section-btn" onClick={() => removeSection(idx)}>
                                                <X size={16} /> Remove
                                            </button>
                                        )}
                                    </div>

                                    <div className="form-group">
                                        <label>Sub Heading</label>
                                        <input
                                            placeholder="e.g. Why Location Matters"
                                            value={sec.subHeading}
                                            onChange={e => updateSection(idx, 'subHeading', e.target.value)}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Passage / Text</label>
                                        <textarea
                                            placeholder="Write the body text for this section..."
                                            value={sec.passage}
                                            onChange={e => updateSection(idx, 'passage', e.target.value)}
                                            rows={5}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Side Image (optional)</label>
                                        <div className="file-input-wrapper">
                                            <input
                                                type="file"
                                                id={`sec-img-${idx}`}
                                                accept="image/*"
                                                onChange={e => updateSection(idx, 'sideImageFile', e.target.files[0])}
                                            />
                                            <label htmlFor={`sec-img-${idx}`} className="file-label">
                                                <ImageIcon size={18} />
                                                {sec.sideImageFile ? sec.sideImageFile.name : 'Choose side image...'}
                                            </label>
                                        </div>
                                        {sec.sideImageUrl && !sec.sideImageFile && (
                                            <div className="current-img-preview">
                                                <img src={sec.sideImageUrl} alt="side" />
                                                <span>Current side image</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}

                            <button type="button" className="add-section-btn" onClick={addSection}>
                                <PlusCircle size={18} /> Add Another Section
                            </button>
                        </div>

                        <button type="submit" className="save-blog-btn" disabled={uploading}>
                            {uploading ? <><Loader2 className="spinning" size={18} /> Saving...</> : (isEditing ? 'Update Post' : 'Publish Blog')}
                        </button>
                    </form>
                </div>
            )}

            <div className="blogs-grid">
                {loading ? (
                    <div className="loading-state"><Loader2 className="spinning" /><span>Fetching blogs...</span></div>
                ) : blogs.length > 0 ? (
                    blogs.map(blog => (
                        <div key={blog.id} className="blog-admin-card">
                            <div className="blog-card-image">
                                <img src={blog.imageUrl} alt={blog.title} />
                                <div className="card-actions">
                                    <button onClick={() => handleEdit(blog)} className="blog-edit-btn" title="Edit"><Edit2 size={16} /></button>
                                    <button onClick={() => handleDelete(blog.id)} className="blog-delete-btn" title="Delete"><Trash2 size={16} /></button>
                                </div>
                            </div>
                            <div className="blog-card-content">
                                <div className="blog-meta">
                                    <span className="blog-date">{new Date(blog.createdAt).toLocaleDateString()}</span>
                                    <span className="blog-status-pill">Published</span>
                                </div>
                                <h3 className="blog-title">{blog.title}</h3>
                                <p className="blog-excerpt">
                                    {blog.sections?.[0]?.passage
                                        ? blog.sections[0].passage.substring(0, 100) + '...'
                                        : (blog.content || '').substring(0, 100) + '...'}
                                </p>
                                <div className="blog-card-footer">
                                    <span className="read-info"><BookOpen size={14} /> {blog.sections?.length || 1} section{blog.sections?.length !== 1 ? 's' : ''}</span>
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="empty-state"><BookOpen size={48} /><p>No blogs yet. Create your first rich article!</p></div>
                )}
            </div>
        </div>
    );
};

export default Blogs;
