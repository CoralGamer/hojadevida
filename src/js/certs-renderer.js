import { db } from '../firebase-config.js';
import { collection, query, orderBy, getDocs } from "firebase/firestore";

/**
 * Builds a premium HTML card structure for a certification.
 */
function buildCardHtml(cert) {
    const logoHtml = cert.logoUrl 
        ? `<img src="${cert.logoUrl}" class="w-full h-full object-contain rounded-xl" alt="${cert.institucion}">` 
        : `<span class="text-xl">${cert.emoji || '🎓'}</span>`;

    // Premium status badge
    let statusClasses = 'bg-green-50 text-green-700 border border-green-200/50';
    if (cert.estado) {
        const lowerStatus = cert.estado.toLowerCase();
        if (lowerStatus.includes('curso') || lowerStatus.includes('progreso') || lowerStatus.includes('actual')) {
            statusClasses = 'bg-amber-50 text-amber-700 border border-amber-200/50';
        } else if (lowerStatus.includes('suspendido') || lowerStatus.includes('pausa')) {
            statusClasses = 'bg-red-50 text-red-700 border border-red-200/50';
        }
    }
    const statusHtml = cert.estado 
        ? `<span class="px-2.5 py-0.5 text-[9px] font-extrabold uppercase rounded-full tracking-wider ${statusClasses}">${cert.estado}</span>` 
        : '';

    // Description text
    const descriptionHtml = cert.descripcion 
        ? `<p class="text-xs text-gray-500 font-light mt-3 leading-relaxed border-t border-gray-100/80 pt-2.5 line-clamp-3">${cert.descripcion}</p>` 
        : '';

    // Action arrow for linked credentials
    const linkHtml = cert.enlace 
        ? `<div class="mt-4 flex items-center gap-1.5 text-[10px] font-bold text-[#1A73E8] uppercase tracking-wider group-hover:translate-x-1.5 transition-transform">
            Ver credencial
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
           </div>`
        : '';

    if (cert.enlace) {
        return `
            <a href="${cert.enlace}" target="_blank" class="bg-white p-6 rounded-3xl group hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 border border-gray-100/80 hover:border-blue-100/60 flex flex-col justify-between min-h-[190px] no-underline text-inherit">
                <div>
                    <div class="flex justify-between items-start mb-4">
                        <div class="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center p-2 group-hover:scale-110 transition-transform shadow-xs border border-gray-100">
                            ${logoHtml}
                        </div>
                        ${statusHtml}
                    </div>
                    <h4 class="font-bold text-sm md:text-base text-gray-800 group-hover:text-blue-600 transition-colors leading-tight">${cert.titulo}</h4>
                    <p class="text-xs font-semibold text-gray-500 flex items-center gap-1.5 mt-1">
                        <span>${cert.institucion}</span>
                        <span class="text-gray-300">•</span>
                        <span class="font-mono text-gray-400">${cert.fecha}</span>
                    </p>
                    ${descriptionHtml}
                </div>
                ${linkHtml}
            </a>
        `;
    } else {
        return `
            <div class="bg-white p-6 rounded-3xl group hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 border border-gray-100/80 hover:border-blue-100/30 flex flex-col justify-between min-h-[190px]">
                <div>
                    <div class="flex justify-between items-start mb-4">
                        <div class="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center p-2 group-hover:scale-110 transition-transform shadow-xs border border-gray-100">
                            ${logoHtml}
                        </div>
                        ${statusHtml}
                    </div>
                    <h4 class="font-bold text-sm md:text-base text-gray-800 leading-tight">${cert.titulo}</h4>
                    <p class="text-xs font-semibold text-gray-500 flex items-center gap-1.5 mt-1">
                        <span>${cert.institucion}</span>
                        <span class="text-gray-300">•</span>
                        <span class="font-mono text-gray-400">${cert.fecha}</span>
                    </p>
                    ${descriptionHtml}
                </div>
            </div>
        `;
    }
}

/**
 * Fetches categories and certifications from Firestore and renders them grouped.
 * @param {string} containerId - The ID of the container element (e.g. 'certsContainer')
 */
export async function renderCertifications(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    try {
        // 1. Fetch categories
        const categoriesQuery = query(collection(db, "categorias_certificaciones"), orderBy("orden", "asc"));
        const categoriesSnapshot = await getDocs(categoriesQuery);
        
        const categories = [];
        categoriesSnapshot.forEach(docSnap => {
            categories.push({
                id: docSnap.id,
                ...docSnap.data()
            });
        });

        // 2. Fetch certifications
        const certsQuery = query(collection(db, "certificaciones"), orderBy("orden", "asc"));
        const certsSnapshot = await getDocs(certsQuery);
        
        const certifications = [];
        certsSnapshot.forEach(docSnap => {
            certifications.push({
                id: docSnap.id,
                ...docSnap.data()
            });
        });

        // If no certifications, show a fallback message
        if (certifications.length === 0) {
            container.innerHTML = `
                <div class="py-8 text-center text-gray-500 font-medium bg-white rounded-3xl border border-gray-100 p-6">
                    No se encontraron certificaciones. Agrega algunas desde el panel de administración.
                </div>
            `;
            return;
        }

        // Group certifications by categoryId
        const certsByCategory = {};
        certifications.forEach(cert => {
            if (!certsByCategory[cert.categoriaId]) {
                certsByCategory[cert.categoriaId] = [];
            }
            certsByCategory[cert.categoriaId].push(cert);
        });

        // Prepare HTML content
        let htmlContent = '';

        // Loop through categories to preserve their order
        categories.forEach(category => {
            const categoryCerts = certsByCategory[category.id] || [];
            if (categoryCerts.length === 0) return; // Skip categories without certs

            // Separate cards from pills
            const cards = categoryCerts.filter(c => c.tipo !== 'pildora');
            const pills = categoryCerts.filter(c => c.tipo === 'pildora');

            let categoryHtml = `<div class="mb-10 last:mb-0">`;
            
            // Category header
            categoryHtml += `
                <h3 class="text-xs font-black text-gray-400 uppercase mb-4 tracking-[0.3em] flex items-center gap-2 ml-2">
                    <span class="w-1.5 h-1.5 rounded-full bg-[#34A853]"></span>
                    ${category.nombre}
                </h3>
            `;

            // Render cards if any
            if (cards.length > 0) {
                categoryHtml += `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">`;
                cards.forEach(cert => {
                    categoryHtml += buildCardHtml(cert);
                });
                categoryHtml += `</div>`;
            }

            // Render pills if any
            if (pills.length > 0) {
                categoryHtml += `<div class="flex flex-wrap gap-2 ml-2">`;
                pills.forEach(cert => {
                    const emojiPrefix = cert.emoji ? `${cert.emoji} ` : '';
                    const statusSuffix = cert.estado ? ` (${cert.estado})` : '';
                    if (cert.enlace) {
                        categoryHtml += `
                            <a href="${cert.enlace}" target="_blank" class="px-4 py-2 bg-white hover:bg-gray-50 transition-all rounded-full text-[10px] font-bold text-blue-600 hover:text-blue-800 border border-gray-100 flex items-center gap-1 no-underline italic">
                                <span>${emojiPrefix}${cert.titulo} - ${cert.institucion} (${cert.fecha})${statusSuffix}</span>
                                <svg class="w-3 h-3 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                            </a>
                        `;
                    } else {
                        categoryHtml += `
                            <span class="px-4 py-2 bg-white rounded-full text-[10px] font-bold text-gray-600 border border-gray-100 italic">
                                ${emojiPrefix}${cert.titulo} - ${cert.institucion} (${cert.fecha})${statusSuffix}
                            </span>
                        `;
                    }
                });
                categoryHtml += `</div>`;
            }

            categoryHtml += `</div>`;
            htmlContent += categoryHtml;
        });

        // If we grouped some certifications without a category (orphans)
        const orphanCerts = certifications.filter(c => !categories.some(cat => cat.id === c.categoriaId));
        if (orphanCerts.length > 0) {
            let orphanHtml = `<div class="mb-10 last:mb-0">`;
            orphanHtml += `
                <h3 class="text-xs font-black text-gray-400 uppercase mb-4 tracking-[0.3em] flex items-center gap-2 ml-2">
                    <span class="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                    Otras Certificaciones y Cursos
                </h3>
            `;
            orphanHtml += `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">`;
            orphanCerts.forEach(cert => {
                orphanHtml += buildCardHtml(cert);
            });
            orphanHtml += `</div></div>`;
            htmlContent += orphanHtml;
        }

        container.innerHTML = htmlContent;

    } catch (error) {
        console.error("Error rendering certifications:", error);
        container.innerHTML = `
            <div class="py-8 text-center text-red-500 font-medium bg-white rounded-3xl border border-red-100 p-6">
                Error al cargar formación y certificaciones.
            </div>
        `;
    }
}
