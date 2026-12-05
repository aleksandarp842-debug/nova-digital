(() => {
'use strict';

const root = document.querySelector('[data-nova-reviews]');
if (!root) return;

const t = (bg, en) =>
    document.documentElement.lang === 'en' ? en : bg;

const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;
    return n;
};

const button = (txt, fn) => {
    const b = el('button', '', txt);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
};

let db, product, user;
let rows = [];
let rating = 0;
let editing = null;
let busy = false;
let ready = false;
let epoch = 0;

const avatarCache = new Map();

const heading = el('h2');
const summary = el('div', 'nr-summary');
const notice = el('p', 'nr-muted');
const form = el('form');
const label = el('h3');
const stars = el('div', 'nr-rating');
const input = el('textarea');
const actions = el('div', 'nr-actions');
const list = el('div');
const guest = el('p');
const login = el('a');

notice.setAttribute('role', 'status');
input.maxLength = 2000;
input.required = true;
login.href = './';
guest.append(login);

const submit = el('button');
submit.type = 'submit';

const cancel = button('', () => {
    reset();
    render();
});

actions.append(submit, cancel);
form.append(label, stars, input, actions);

root.replaceChildren(
    heading, summary, notice, guest, form, list
);

/* RESET REVIEW FORM */

function reset() {
    editing = null;
    rating = 0;
    input.value = '';
}

/* PROFILE AVATAR SYSTEM */

async function getAvatarUrl(path) {

    if (!path || !db) return null;

    const cached = avatarCache.get(path);

    if (cached && cached.expires > Date.now()) {
        return cached.url;
    }

    try {

        const { data, error } = await db.storage
            .from('avatars')
            .createSignedUrl(path, 300);

        if (error || !data?.signedUrl) {
            return null;
        }

        avatarCache.set(path, {
            url: data.signedUrl,
            expires: Date.now() + 240000
        });

        return data.signedUrl;

    } catch (error) {

        console.error('Avatar error:', error);
        return null;
    }
}

function createAvatar(review, name) {

    const avatar = el(
        'span',
        'nr-avatar',
        Array.from(name)[0]?.toUpperCase() || 'G'
    );

    avatar.style.overflow = 'hidden';
    avatar.style.flexShrink = '0';

    if (review.avatar) {

        getAvatarUrl(review.avatar).then(url => {

            if (!url || !avatar.isConnected) return;

            const img = document.createElement('img');

            img.alt = '';
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';
            img.style.display = 'block';

            img.onload = () => {
                if (avatar.isConnected) {
                    avatar.replaceChildren(img);
                }
            };

            img.src = url;
        });
    }

    return avatar;
}

/* RENDER REVIEWS */

function render() {

    heading.textContent = t(
        'Отзиви и оценки',
        'Reviews & ratings'
    );

    const average = rows.length
        ? (rows.reduce((s, r) => s + r.rating, 0)
            / rows.length).toFixed(1)
        : '—';

    const reviewCount = rows.length === 1
        ? t('1 отзив', '1 review')
        : rows.length + ' ' + t('отзива', 'reviews');

    summary.replaceChildren(
        el('div', 'nr-score', average + ' / 5'),
        el('div', 'nr-muted', reviewCount)
    );

    guest.hidden = !ready || !!user;

    login.textContent = t(
        'Влез в профила си от магазина, за да напишеш отзив.',
        'Sign in from the store to write a review.'
    );

    const mine = rows.find(r => r.is_mine);

    form.hidden =
        !ready || !user || (!!mine && !editing);

    label.textContent = editing
        ? t('Редактирай отзив', 'Edit review')
        : t('Напиши отзив', 'Write a review');

    input.placeholder = t(
        'Сподели мнението си за играта…',
        'Share your opinion about the game…'
    );

    input.setAttribute(
        'aria-label',
        input.placeholder
    );

    stars.replaceChildren();

    for (let i = 1; i <= 5; i++) {

        const b = button(
            i <= rating ? '★' : '☆',
            () => {
                rating = i;
                render();
            }
        );

        b.setAttribute('aria-label', i + ' / 5');

        b.setAttribute(
            'aria-pressed',
            String(i <= rating)
        );

        b.disabled = busy;

        stars.append(b);
    }

    submit.textContent = editing
        ? t('Запази', 'Save')
        : t('Публикувай', 'Publish');

    submit.disabled = busy || !rating;
    input.disabled = busy;

    cancel.textContent = t('Отказ', 'Cancel');
    cancel.hidden = !editing;
    cancel.disabled = busy;

    list.replaceChildren();

    if (ready && !rows.length) {

        list.append(
            el('p', 'nr-muted', t(
                'Все още няма отзиви.',
                'No reviews yet.'
            ))
        );
    }

    for (const r of rows) {

        const entry = el('article', 'nr-entry');

        const author = el('div', 'nr-author');

        const name = String(
            r.nickname || 'Gamer'
        );

        const avatar = createAvatar(r, name);

        author.append(
            avatar,
            el('strong', '', name)
        );

        const date = new Date(
            r.created_at
        ).toLocaleDateString(
            document.documentElement.lang === 'en'
                ? 'en-GB'
                : 'bg-BG'
        );

        entry.append(
            author,

            el(
                'div',
                'nr-stars',
                '★'.repeat(r.rating) +
                '☆'.repeat(5 - r.rating)
            ),

            el(
                'div',
                'nr-muted',
                date
            ),

            el(
                'p',
                'nr-comment',
                r.comment
            )
        );

        if (r.is_mine && user) {

            const a = el('div', 'nr-actions');

            const edit = button(
                t('Редактирай', 'Edit'),
                () => {

                    editing = r.id;
                    rating = r.rating;
                    input.value = r.comment;

                    render();
                    input.focus();
                }
            );

            const del = button(
                t('Изтрий', 'Delete'),
                async () => {

                    if (busy || !confirm(t(
                        'Да изтриеш ли отзива?',
                        'Delete your review?'
                    ))) return;

                    await mutate(() =>
                        db.from('reviews')
                            .delete()
                            .eq('id', r.id)
                            .select('id, reviews_enabled')
                            .single()
                    );
                }
            );

            edit.disabled = busy;
            del.disabled = busy;

            a.append(edit, del);
            entry.append(a);
        }

        list.append(entry);
    }
}

/* LOAD REVIEWS FROM SUPABASE */

async function load() {

    const seq = ++epoch;

    ready = false;
    rows = [];
    avatarCache.clear();

    render();

    notice.textContent = t(
        'Зареждане…',
        'Loading…'
    );

    try {

        const { data, error } = await db.rpc(
            'get_game_reviews',
            { p_product_id: product.id }
        );

        if (seq !== epoch) return;
        if (error) throw error;

        rows = data || [];
        ready = true;

        notice.textContent = '';

    } catch (e) {

        if (seq !== epoch) return;

        rows = [];

        notice.textContent = t(
            'Отзивите не могат да се заредят.',
            'Could not load reviews.'
        );

        console.error(e);
    }

    render();
}

/* CREATE, EDIT AND DELETE */

async function mutate(fn) {

    if (busy || !user || !ready) return;

    busy = true;

    render();

    try {

        const { error } = await fn();

        if (error) throw error;

        reset();

        await load();

    } catch (e) {

        notice.textContent = t(
            'Промяната не бе потвърдена. Опитай отново.',
            'Change could not be confirmed. Try again.'
        );

        console.error(e);

    } finally {

        busy = false;

        render();
    }
}

/* SUBMIT REVIEW */

form.addEventListener('submit', async e => {

    e.preventDefault();

    const comment = input.value.trim();

    if (
        !comment ||
        !rating ||
        !user ||
        busy
    ) return;

    const values = {
        rating,
        comment
    };

    await mutate(() =>

        editing

            ? db.from('reviews')
                .update(values)
                .eq('id', editing)
                .select('id')
                .single()

            : db.from('reviews')
                .insert({
                    ...values,
                    user_id: user.id,
                    product_id: product.id
                })
                .select('id')
                .single()
    );
});

/* LANGUAGE SYSTEM */

new MutationObserver(render).observe(
    document.documentElement,
    {
        attributes: true,
        attributeFilter: ['lang']
    }
);

render();

/* INITIALIZE SUPABASE */

(async () => {

    try {

        db = window.supabase.createClient(
            'https://mroxydyneexcvwdxmdza.supabase.co',
            'sb_publishable_mx19RysYD6D6L95PyvS-Cg_9ws_BXN6'
        );

        const { data, error } = await db
            .from('store_products')
            .select('id')
            .eq('slug', root.dataset.novaReviews)
            .eq('category', 'game')
            .eq('active', true)
            .single();

        if (error) throw error;

       product = data;
        console.log('REVIEWS DEBUG:', product);

if (!product.reviews_enabled) {
    root.style.display = 'none';
    return;
}

root.style.display = '';

        const session = await db.auth.getSession();

        if (session.error) throw session.error;

        user = session.data.session?.user || null;

        db.auth.onAuthStateChange((_event, session) => {

            const next = session?.user || null;

            if (next?.id === user?.id) return;

            user = next;

            ready = false;
            rows = [];
            epoch++;

            avatarCache.clear();

            reset();
            render();

            setTimeout(load, 0);
        });

        await load();

    } catch (e) {

        notice.textContent = t(
            'Системата за отзиви е недостъпна.',
            'Reviews are unavailable.'
        );

        console.error(e);
    }

})();

})();
