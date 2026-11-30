// 角色关系图：滚轮缩放 + 按住拖动 + 双击重置
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const viewer = document.getElementById('relationViewer');
        const image = document.getElementById('relationImage');
        const level = document.getElementById('relationZoomLevel');
        if (!viewer || !image) return;

        let scale = 1;
        let x = 0;
        let y = 0;
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        function apply() {
            image.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + scale + ')';
            if (level) level.textContent = Math.round(scale * 100) + '%';
        }

        function setScale(next, clientX, clientY) {
            next = Math.min(6, Math.max(0.2, next));
            const rect = viewer.getBoundingClientRect();
            const px = (typeof clientX === 'number' ? clientX - rect.left : rect.width / 2);
            const py = (typeof clientY === 'number' ? clientY - rect.top : rect.height / 2);
            // 以指针位置为中心缩放
            x = px - (px - x) * (next / scale);
            y = py - (py - y) * (next / scale);
            scale = next;
            apply();
        }

        function reset() {
            scale = 1;
            x = 0;
            y = 0;
            apply();
        }

        viewer.addEventListener('wheel', function (e) {
            e.preventDefault();
            setScale(scale + (e.deltaY < 0 ? 0.15 : -0.15), e.clientX, e.clientY);
        }, { passive: false });

        viewer.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            viewer.setPointerCapture(e.pointerId);
            viewer.classList.add('dragging');
        });

        viewer.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            x += e.clientX - lastX;
            y += e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            apply();
        });

        function stopDrag(e) {
            dragging = false;
            viewer.classList.remove('dragging');
            if (e && viewer.hasPointerCapture(e.pointerId)) {
                viewer.releasePointerCapture(e.pointerId);
            }
        }

        viewer.addEventListener('pointerup', stopDrag);
        viewer.addEventListener('pointercancel', stopDrag);
        viewer.addEventListener('dblclick', reset);

        const zoomIn = document.getElementById('relationZoomIn');
        const zoomOut = document.getElementById('relationZoomOut');
        const zoomReset = document.getElementById('relationZoomReset');
        if (zoomIn) zoomIn.addEventListener('click', function () { setScale(scale + 0.25); });
        if (zoomOut) zoomOut.addEventListener('click', function () { setScale(scale - 0.25); });
        if (zoomReset) zoomReset.addEventListener('click', reset);

        image.style.transformOrigin = '0 0';
        apply();
    });
})();
