/* =====================================================
   FinManager — UI / Aplicação
   Persistência: SQLite (sql.js) por família — ver db.js
   ===================================================== */
(function () {
    'use strict';

    // ============== Constantes / utilidades ==============

    const ICONS = {
        home:     'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
        cart:     'M7 4h-2l-3 0v2h2l3.6 7.59-1.35 2.45A2 2 0 0 0 9 19h12v-2H9.42a.25.25 0 0 1-.22-.37L10.1 15h7.45a2 2 0 0 0 1.79-1.11l3.58-7.16A1 1 0 0 0 22 5H6.21l-.94-2zM7 20a2 2 0 1 0 4 0 2 2 0 0 0-4 0zm10 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0z',
        gamepad:  'M21 6H3a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zM10 13H7v3H5v-3H2v-2h3V8h2v3h3v2zm5 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4 3a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
        car:      'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h12v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-8l-2.08-5.99zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 11l1.5-4.5h11L19 11H5z',
        coffee:   'M2 21h18v-2H2v2zM20 8h-2V5h2zm0-5h-4v8c0 2.21-1.79 4-4 4H8c-2.21 0-4-1.79-4-4V3H2v8a6 6 0 0 0 6 6h4a6 6 0 0 0 6-6h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z',
        health:   'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-2 11h-3v3h-4v-3H7v-4h3V7h4v3h3v4z',
        shirt:    'M21.6 6.65 16.5 4l-1 1a4.5 4.5 0 0 1-7 0L7.5 4 2.4 6.65a1 1 0 0 0-.46 1.34l2.4 4.79 2.66-1.33V20a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-8.55L19.66 12.78l2.4-4.79a1 1 0 0 0-.46-1.34z',
        book:     'M19 2H5C3.9 2 3 2.9 3 4v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 18H5V4h14v16zM7 6h10v2H7zm0 4h10v2H7zm0 4h7v2H7z',
        wallet:   'M21 7H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zm0 10H5V9h16v8zm-4-3a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM3 5h14V3H3v2z',
        gift:     'M20 7h-3.17c.11-.31.17-.65.17-1a3 3 0 0 0-5.5-1.65A3 3 0 0 0 6 5c0 .35.06.69.17 1H3a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zM15 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-6 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM4 9h7v2H4V9zm15 11H5v-9h6v9h2v-9h6v9zm1-11h-7V9h7v2z',
        bank:     'M12 2 2 7v2h20V7L12 2zM5 11v7h2v-7H5zm6 0v7h2v-7h-2zm6 0v7h2v-7h-2zM3 20v2h18v-2H3z',
        chart:    'M3 21h18v-2H3v2zM5 17h2v-7H5v7zm4 0h2V8H9v9zm4 0h2v-5h-2v5zm4 0h2V6h-2v11z',
        school:   'M5 13.18v4L12 21l7-3.82v-4L12 17 5 13.18zM12 3 1 9l11 6 9-4.91V17h2V9L12 3z',
        help:     'M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm0-14c-2.21 0-4 1.79-4 4h2a2 2 0 1 1 4 0c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z',
        user:     'M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm0 2c-3 0-9 1.5-9 4.5V21h18v-2.5c0-3-6-4.5-9-4.5z',
        plane:    'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z',
        tag:      'M21.41 11.58 12.42 2.59A2 2 0 0 0 11 2H4a2 2 0 0 0-2 2v7c0 .55.22 1.05.59 1.41l8.99 8.99a2 2 0 0 0 2.83 0l7-7a2 2 0 0 0 0-2.82zM5.5 7A1.5 1.5 0 1 1 7 5.5 1.5 1.5 0 0 1 5.5 7z',
        paw:      'M4.5 9.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5S6.83 8 6 8s-1.5.67-1.5 1.5zm4.5-4c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5S11.33 4 10.5 4 9 4.67 9 5.5zm6 0c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5S17.33 4 16.5 4 15 4.67 15 5.5zm4.5 4c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5S21.83 8 21 8s-1.5.67-1.5 1.5zM17.34 14.86c-.87-1.02-1.6-1.89-2.48-2.91-.46-.54-1.05-1.08-1.75-1.32-.11-.04-.22-.07-.33-.09-.25-.04-.52-.04-.78-.04s-.53 0-.79.05c-.11.02-.22.05-.33.09-.7.24-1.28.78-1.75 1.32-.87 1.02-1.6 1.89-2.48 2.91-1.31 1.31-2.92 2.76-2.62 4.79.29 1.02 1.02 2.03 2.33 2.32.73.15 3.06-.44 5.54-.44h.18c2.48 0 4.81.58 5.54.44 1.31-.29 2.04-1.31 2.33-2.32.31-2.04-1.3-3.49-2.61-4.8z',
        device:   'M21 14H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1zm-9 4 7 4H5l7-4z',
        pot:      'M19 8h-1V3H6v5H5a3 3 0 0 0-3 3v3a3 3 0 0 0 3 3h1v3h12v-3h1a3 3 0 0 0 3-3v-3a3 3 0 0 0-3-3zM8 5h8v3H8V5zm10 14H6v-2h12v2zm2-5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3z',
        brush:    'M7 14a3 3 0 0 0-3 3c0 1.31-1.16 2-2 2 .92 1.22 2.49 2 4 2a4 4 0 0 0 4-4 3 3 0 0 0-3-3zm13.71-9.37-1.34-1.34a1 1 0 0 0-1.41 0L9 12.25 11.75 15l8.96-8.96a1 1 0 0 0 0-1.41z',
        washer:   'M19 1H5C3.9 1 3 1.9 3 3v18c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V3c0-1.1-.9-2-2-2zM7.5 4a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm11.5 0h-1.5v3H19V4zM12 20a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
        tent:     'M12 3 2 21h7l3-7 3 7h7L12 3z',
        kit:      'M20 6h-4V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zM10 4h4v2h-4V4zm6 11h-3v3h-2v-3H8v-2h3v-3h2v3h3v2z',
        shoe:     'M2 17h20v3H2v-3zm2-1c0-2 2-4 4-5 .5-.25 1.4-.5 1.5-1 .15-.7-.5-1-.5-2 0-.6.4-1 1-1h2c.6 0 1 .4 1 1 0 1-.5 1.3-.5 2 .1.5 1 .75 1.5 1 2 1 4 3 4 5H4z',
        more:     'M6 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
        card:     'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4H4V6h16v2zm0 10H4v-6h16v6z',
        food:     'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
        restaurant:'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
        gas:      'M19.77 7.23l.01-.01-3.72-3.72L15 4.56l2.11 2.11c-.94.36-1.61 1.26-1.61 2.33 0 1.38 1.12 2.5 2.5 2.5.36 0 .69-.08 1-.21v7.21c0 .55-.45 1-1 1s-1-.45-1-1V14c0-1.1-.9-2-2-2h-1V5c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v16h10v-7.5h1.5v5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5zm6 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z',
        phone:    'M6.62 10.79a15.15 15.15 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.4 21 3 13.6 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z',
        wifi:     'M1 9l2 2a12.88 12.88 0 0 1 18 0l2-2C16.73 2.99 7.27 2.99 1 9zm8 8l3 3 3-3a4.24 4.24 0 0 0-6 0zm-4-4l2 2a7.07 7.07 0 0 1 10 0l2-2C15.14 9.14 8.87 9.14 5 13z',
        music:    'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z',
        heart:    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
        baby:     'M12 2a5 5 0 0 0-5 5v1H5a2 2 0 0 0-2 2v3a7 7 0 0 0 6 6.92V22h2v-2.08A7 7 0 0 0 17 13v-3a2 2 0 0 0-2-2h-2V7a3 3 0 0 1 6 0h2a5 5 0 0 0-5-5zM8 14a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm8 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2z',
        bus:      'M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 10H6V6h12v4z',
        train:    'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5V21h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 10H6V6h12v4z',
        film:     'M18 4v1h-2V4H8v1H6V4H4v16h2v-1h2v1h8v-1h2v1h2V4h-2zM8 17H6v-2h2v2zm0-4H6v-2h2v2zm0-4H6V7h2v2zm10 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V7h2v2z',
        gym:      'M20.57 14.86l-1.43-1.43 2.12-2.12-3.54-3.54-2.12 2.12-1.43-1.43 2.12-2.12-1.41-1.41-6.36 6.36 1.41 1.41 2.12-2.12 1.43 1.43-2.12 2.12 3.54 3.54 2.12-2.12 1.43 1.43 1.41-1.41-2.12-2.12 1.43 1.43 1.41-1.41zM7 5.62L5.62 7 8.5 9.88 10 8.38 7 5.62zM16.5 14.12L14 16.62 16.88 19.5 18.38 18l-1.88-1.88z',
        pill:     'M4.22 11.29l6.36-6.36a4 4 0 0 1 5.66 5.66l-6.36 6.36a4 4 0 1 1-5.66-5.66zm1.41 1.41a2 2 0 0 0 2.83 2.83l.95-.95-2.83-2.83-.95.95zm7.78-7.78l-.95.95 2.83 2.83.95-.95a2 2 0 0 0-2.83-2.83z',
        scissors: 'M9.64 7.64c.23-.5.36-1.05.36-1.64 0-2.21-1.79-4-4-4S2 3.79 2 6s1.79 4 4 4c.59 0 1.14-.13 1.64-.36L10 12l-2.36 2.36C7.14 14.13 6.59 14 6 14c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4c0-.59-.13-1.14-.36-1.64L12 14l7 7h3v-1L9.64 7.64zM6 8c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm0 12c-1.1 0-2-.89-2-2s.9-2 2-2 2 .89 2 2-.9 2-2 2zm6-7.5c-.28 0-.5-.22-.5-.5s.22-.5.5-.5.5.22.5.5-.22.5-.5.5zM19 3l-6 6 2 2 7-7V3z',
        key:      'M12.65 10A5.99 5.99 0 0 0 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6a5.99 5.99 0 0 0 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z',
        lock:     'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm3 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
        globe:    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1a2 2 0 0 0 2 2v1.93zm6.9-2.54A1.99 1.99 0 0 0 16 16h-1v-3a1 1 0 0 0-1-1H8v-2h2a1 1 0 0 0 1-1V7h2a2 2 0 0 0 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z',
        bolt:     'M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C10.07 9.06 12.5 5 12.5 5h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z',
        leaf:     'M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.10.0.0.5.34.01C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z',
        water:    'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0L12 2.69z',
        fire:     'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z',
        star:     'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
        bell:     'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
        trophy:   'M19 5h-2V3H7v2H5a2 2 0 0 0-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5.01 5.01 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7a2 2 0 0 0-2-2zM5 8V7h2v3.82A3.01 3.01 0 0 1 5 8zm14 0c0 1.29-.78 2.4-1.89 2.82V7H19v1z',
        target:   'M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10 10-4.49 10-10S17.51 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm0 10c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
        group:    'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
        tv:       'M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z',
        bike:     'M15.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM5 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5zm5.8-10l2.4-2.4.8.8c1.3 1.3 3 2.1 5.1 2.1V9c-1.5 0-2.7-.6-3.6-1.5l-1.9-1.9c-.5-.4-1-.6-1.6-.6s-1.1.2-1.4.6L7.8 8.4c-.4.4-.6.9-.6 1.4 0 .6.2 1.1.6 1.4L11 14v5h2v-6.2l-2.2-2.3zM19 12c-2.8 0-5 2.2-5 5s2.2 5 5 5 5-2.2 5-5-2.2-5-5-5zm0 8.5c-1.9 0-3.5-1.6-3.5-3.5s1.6-3.5 3.5-3.5 3.5 1.6 3.5 3.5-1.6 3.5-3.5 3.5z',
        work:     'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
        house:    'M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm5 15h-2v-6H9v6H7v-7.81l5-4.5 5 4.5V18z',
        piggy:    'M19.83 7.5l-2.27-2.27c.07-.42.18-.81.18-1.23 0-1.66-1.34-3-3-3-.48 0-.94.12-1.36.32L12.28 0H9.5v2.5C6.47 2.5 4 4.97 4 8v2.5H2v3h2.25c.41 2.66 2.3 4.84 4.75 5.66V22h6v-2.84c1.7-.57 3.14-1.82 4.04-3.41l1.46 1.46L22 15.83 19.83 7.5zM16 14c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-2.5-6.5c0 .83-.67 1.5-1.5 1.5s-1.5-.67-1.5-1.5.67-1.5 1.5-1.5 1.5.67 1.5 1.5z',
        receipt:  'M18 17H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V7h12v2zM3 22l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20z',
        coin:     'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.41 16.09V20h-2.67v-1.93c-1.71-.36-3.16-1.46-3.27-3.4h1.96c.1 1.05.82 1.87 2.65 1.87 1.96 0 2.4-.98 2.4-1.59 0-.83-.44-1.61-2.67-2.14-2.48-.6-4.18-1.62-4.18-3.67 0-1.72 1.39-2.84 3.11-3.21V4h2.67v1.95c1.86.45 2.79 1.86 2.85 3.39H14.3c-.05-1.11-.64-1.87-2.22-1.87-1.5 0-2.4.68-2.4 1.64 0 .84.65 1.39 2.67 1.91s4.18 1.39 4.18 3.91c-.01 1.83-1.38 2.83-3.12 3.16z',
        transfer: 'M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3z'
    };

    // Sempre todos os ícones definidos em ICONS (fonte única da biblioteca)
    const ALL_ICON_KEYS = Object.keys(ICONS);

    const COLORS = ['#c6934b','#ef5350','#3d5afe','#78d68c','#85c1ff','#ffad60','#ec4899','#a855f7','#489e9e','#f08a3a','#6c8eef','#9aa3b5'];

    const THEME_KEY = 'fm_theme';
    function getTheme() {
        const t = document.documentElement.getAttribute('data-theme');
        return t === 'light' ? 'light' : 'dark';
    }
    function appIconForTheme(theme) {
        return theme === 'light' ? '/icons/icon-light.jpg' : '/icons/icon-dark.jpg';
    }
    function loadingGifForTheme(theme) {
        return theme === 'light' ? '/icons/FIN-loading-claro.gif' : '/icons/FIN-loading-escuro.gif';
    }
    function setLoadingGif(theme) {
        const img = document.getElementById('loading-gif');
        if (!img) return;
        const next = loadingGifForTheme(theme === 'light' || theme === 'dark' ? theme : getTheme());
        if (img.getAttribute('src') !== next) img.src = next;
    }
    function setAppIcons(theme) {
        const href = appIconForTheme(theme) + '?v=' + theme;
        let fav = document.getElementById('app-favicon');
        if (!fav) {
            fav = document.querySelector('link[rel="icon"]');
            if (fav) fav.id = 'app-favicon';
        }
        if (!fav) {
            fav = document.createElement('link');
            fav.id = 'app-favicon';
            fav.rel = 'icon';
            fav.type = 'image/jpeg';
            document.head.appendChild(fav);
        }
        fav.type = 'image/jpeg';
        fav.href = href;

        let touch = document.getElementById('app-touch-icon');
        if (!touch) {
            touch = document.querySelector('link[rel="apple-touch-icon"]');
            if (touch) touch.id = 'app-touch-icon';
        }
        if (!touch) {
            touch = document.createElement('link');
            touch.id = 'app-touch-icon';
            touch.rel = 'apple-touch-icon';
            document.head.appendChild(touch);
        }
        touch.href = href;
    }
    function applyTheme(theme) {
        const t = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', t);
        try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', t === 'light' ? '#eef0f3' : '#121418');
        setAppIcons(t);
        setLoadingGif(t);
        const toggle = document.getElementById('toggle-theme');
        if (toggle) toggle.checked = t === 'light';
    }
    function initTheme() {
        let t = 'dark';
        try {
            const saved = localStorage.getItem(THEME_KEY);
            if (saved === 'light' || saved === 'dark') t = saved;
        } catch (e) {}
        applyTheme(t);
    }

    const $ = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

    function fmtBRL(v) {
        const n = Number(v) || 0;
        const formatted = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(n);
        return formatted.replace('R$', 'R$ ').replace(/\u00A0/g, ' ');
    }
    function fmtBRLshort(v) {
        const n = Math.round(Number(v) || 0);
        return 'R$ ' + n.toLocaleString('pt-BR');
    }
    function isoDate(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }
    function parseISO(s) {
        const [y, m, d] = (s || '').split('-').map(Number);
        return new Date(y, (m || 1) - 1, d || 1);
    }
    function startOfDay(d) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
    function startOfWeek(d) { const x = startOfDay(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
    function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
    function startOfYear(d) { return new Date(d.getFullYear(), 0, 1); }
    function endOfDay(d) { const x = new Date(d); x.setHours(23,59,59,999); return x; }
    function endOfWeek(d) { const x = startOfWeek(d); x.setDate(x.getDate() + 6); return endOfDay(x); }
    function endOfMonth(d) { return endOfDay(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
    function endOfYear(d) { return endOfDay(new Date(d.getFullYear(), 11, 31)); }

    function svg(path, size) {
        const s = size || 22;
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}"><path fill="currentColor" d="${path}"/></svg>`;
    }
    function iconHTML(key, size) {
        const path = ICONS[key] || ICONS.help;
        return svg(path, size || 22);
    }
    function catIconHTML(category, opts) {
        const cls = (opts && opts.className) || '';
        const sm = opts && opts.sm ? 'sm' : '';
        return `<span class="cat-icon ${sm} ${cls}" style="background:${(category && category.color) || '#78d68c'}">${iconHTML((category && category.icon) || 'help', sm ? 18 : 22)}</span>`;
    }
    function isAvatarDataUrl(v) {
        return typeof v === 'string' && v.startsWith('data:image/') && v.length < 160000;
    }
    // Avatares criados no editor guardam a configuracao; ao exibir, redesenhamos com o visual atual
    // (assim avatares antigos ganham o novo estilo 3D automaticamente). Fotos ficam intactas.
    const avatarSrcCache = new Map();
    function resolveAvatarSrc(avatar) {
        if (typeof avatar !== 'string' || !avatar.startsWith('data:image/svg+xml')) return avatar;
        if (avatarSrcCache.has(avatar)) return avatarSrcCache.get(avatar);
        let out = avatar;
        try {
            const cfg = parseFunkoConfig(avatar);
            if (cfg) out = funkoToDataUrl(cfg);
        } catch (e) { /* mantem o original */ }
        if (avatarSrcCache.size > 200) avatarSrcCache.clear();
        avatarSrcCache.set(avatar, out);
        return out;
    }
    // ---- Cosmeticos da lojinha do FinQuest (itens equipados por membro) ----
    const STICKER_EMOJI = { split: '🤝', budget: '📊' };
    const GOAL_SKIN_EMOJI = { pig: '🐷', rocket: '🚀' };
    const CELEBRATION_EMOJI = { stars: '⭐', coins: '🪙' };
    const MASCOT_ACC_EMOJI = { hat: '🎩' };
    let cosmeticsCache = null;
    function invalidateCosmetics() { cosmeticsCache = null; }
    function parseRewardPayload(p) {
        try { return p ? JSON.parse(p) : {}; } catch (e) { return {}; }
    }
    /** { frame, title, accent, goalSkin, fx, mascot, sticker } do membro (so o que estiver equipado). */
    function memberCosmetics(memberId) {
        if (!cosmeticsCache) {
            cosmeticsCache = {};
            let list = [];
            try { list = (window.FinDB && FinDB.game && FinDB.game.loadoutAll) ? FinDB.game.loadoutAll() : []; }
            catch (e) { list = []; }
            for (const r of list) {
                const c = cosmeticsCache[r.member_id] || (cosmeticsCache[r.member_id] = {});
                const p = parseRewardPayload(r.payload);
                if (r.kind === 'frame') c.frame = /^[\w-]+$/.test(p.css || '') ? p.css : '';
                else if (r.kind === 'title') c.title = p.label;
                else if (r.kind === 'accent') c.accent = /^#[0-9a-f]{3,8}$/i.test(p.color || '') ? p.color : '';
                else if (r.kind === 'goal_skin') c.goalSkin = p.skin;
                else if (r.kind === 'celebration') c.fx = p.fx;
                else if (r.kind === 'mascot_acc') c.mascot = p.acc;
                else if (r.kind === 'sticker') c.sticker = p.sticker;
            }
        }
        return (memberId && cosmeticsCache[memberId]) || {};
    }
    function playCelebration(fx) {
        const emoji = CELEBRATION_EMOJI[fx];
        if (!emoji) return;
        const layer = document.createElement('div');
        layer.className = 'celebration-layer';
        layer.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 16; i++) {
            const s = document.createElement('span');
            s.textContent = emoji;
            s.style.left = `${Math.random() * 100}%`;
            s.style.animationDelay = `${(Math.random() * 0.5).toFixed(2)}s`;
            s.style.fontSize = `${16 + Math.round(Math.random() * 16)}px`;
            layer.appendChild(s);
        }
        document.body.appendChild(layer);
        setTimeout(() => layer.remove(), 2600);
    }

    function memberAvatarHTML(member, size, opts) {
        const frame = member && member.id ? memberCosmetics(member.id).frame : '';
        const cls = [(opts && opts.className) || '', frame ? `frame ${frame}` : ''].join(' ').trim();
        const sm = opts && opts.sm ? 'sm' : '';
        const color = (member && member.color) || '#78d68c';
        const iconSize = size || (sm ? 18 : 22);
        if (member && isAvatarDataUrl(member.avatar)) {
            return `<span class="cat-icon has-photo ${sm} ${cls}" style="background:${color}"><img src="${resolveAvatarSrc(member.avatar)}" alt="" /></span>`;
        }
        return `<span class="cat-icon ${sm} ${cls}" style="background:${color}">${iconHTML((member && member.icon) || 'user', iconSize)}</span>`;
    }
    // ---- Bonequinho estilo Funko (SVG offline) ----
    const FUNKO_SKINS = ['#f6d7b0', '#e8b889', '#c68642', '#8d5524', '#ffe0bd', '#d4a574'];
    const FUNKO_HAIRS = [
        { id: 'short', label: 'Curto' },
        { id: 'long', label: 'Longo' },
        { id: 'bun', label: 'Coque' },
        { id: 'curly', label: 'Cacheado' },
        { id: 'mohawk', label: 'Moicano' },
        { id: 'bang', label: 'Franja' },
        { id: 'bald', label: 'Careca' }
    ];
    const FUNKO_HAIR_COLORS = ['#1f1a17', '#3b2314', '#6b3f1d', '#c45c26', '#d4a017', '#ef5350', '#3d5afe', '#9aa3b5'];
    const FUNKO_EYES = [
        { id: 'classic', label: 'Clássico' },
        { id: 'big', label: 'Grandes' },
        { id: 'happy', label: 'Feliz' },
        { id: 'wink', label: 'Piscada' }
    ];
    const FUNKO_OUTFITS = [
        { id: 'tee', label: 'Camiseta' },
        { id: 'hoodie', label: 'Moletom' },
        { id: 'dress', label: 'Vestido' },
        { id: 'suit', label: 'Social' }
    ];
    const FUNKO_OUTFIT_COLORS = ['#78d68c', '#3d5afe', '#ef5350', '#ffad60', '#ec4899', '#489e9e', '#1f2937', '#f5f5f5'];
    // Um acessorio por area do personagem: cabeca (cabelo) e rosto (oculos) se combinam.
    // Itens com `shop` so ficam disponiveis para quem comprou o item na lojinha do FinQuest.
    const FUNKO_HEAD_ACC = [
        { id: 'none', label: 'Nenhum' },
        { id: 'cap', label: 'Boné' },
        { id: 'hat', label: 'Chapéu' },
        { id: 'bow', label: 'Laço' },
        { id: 'headphones', label: 'Fone' },
        { id: 'star', label: 'Estrela' }
    ];
    const FUNKO_FACE_ACC = [
        { id: 'none', label: 'Nenhum' },
        { id: 'glasses', label: 'Óculos' },
        { id: 'sunglasses', label: 'Óculos de sol', shop: 'glasses_sun' },
        { id: 'round', label: 'Redondo dourado', shop: 'glasses_round' },
        { id: 'heart', label: 'Coração', shop: 'glasses_heart' },
        { id: 'party', label: 'Estrela festa', shop: 'glasses_party' },
        { id: 'cyber', label: 'Visor cyber', shop: 'glasses_cyber' }
    ];
    /** Converte o campo antigo `accessory` (um so) em `head`/`face`. */
    function normalizeFunkoAccessories(c) {
        if (c.accessory && c.accessory !== 'none' && (c.head || 'none') === 'none' && (c.face || 'none') === 'none') {
            if (c.accessory === 'glasses') c.face = 'glasses';
            else c.head = c.accessory;
        }
        if (!FUNKO_HEAD_ACC.some(a => a.id === c.head)) c.head = 'none';
        if (!FUNKO_FACE_ACC.some(a => a.id === c.face)) c.face = 'none';
        delete c.accessory;
        return c;
    }

    function defaultFunkoConfig(seedColor) {
        const outfit = FUNKO_OUTFIT_COLORS.includes(seedColor) ? seedColor : FUNKO_OUTFIT_COLORS[0];
        return {
            v: 1,
            skin: 1,
            hair: 'short',
            hairColor: FUNKO_HAIR_COLORS[0],
            eyes: 'classic',
            outfit: 'tee',
            outfitColor: outfit,
            head: 'none',
            face: 'none'
        };
    }

    // ---- helpers de cor (sombras/luzes do visual 3D) ----
    function fkColor(c, fallback) {
        return (typeof c === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(c)) ? c : fallback;
    }
    function fkMix(hex, target, amt) {
        let h = String(hex).replace('#', '');
        if (h.length === 3) h = h.split('').map(x => x + x).join('');
        const n = parseInt(h, 16);
        if (isNaN(n)) return hex;
        const f = v => Math.round(v + (target - v) * amt);
        return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255]
            .map(v => f(v).toString(16).padStart(2, '0')).join('');
    }
    const fkLight = (c, a) => fkMix(c, 255, a);
    const fkDark = (c, a) => fkMix(c, 0, a);
    function fkStarPoints(cx, cy, R, r) {
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const ang = -Math.PI / 2 + i * Math.PI / 5;
            const rad = i % 2 === 0 ? R : r;
            pts.push((cx + rad * Math.cos(ang)).toFixed(1) + ',' + (cy + rad * Math.sin(ang)).toFixed(1));
        }
        return pts.join(' ');
    }

    // Cabelo em duas camadas: "back" (atras da cabeca) e "front" (franja/topo, sobre a testa
    // mas SEMPRE deixando o rosto livre).
    function funkoHairParts(cfg) {
        const F = 'url(#fkh)';
        const gloss = d => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="7" stroke-linecap="round"/>`;
        const sweep = 'M41 92 C34 52 62 22 100 22 C138 22 166 52 159 92 C156 80 152 72 146 66 C132 72 116 64 106 54 C96 66 76 72 56 66 C50 72 46 80 44 92 Z';
        const topGloss = gloss('M64 44 Q100 26 138 44');
        switch (cfg.hair) {
            case 'bald':
                return { back: '', front: '' };
            case 'long':
                return {
                    back: `<path d="M38 92 C28 40 64 16 100 16 C136 16 172 40 162 92 L168 148 C168 166 150 170 138 160 L62 160 C50 170 32 166 32 148 Z" fill="${F}"/>`,
                    front: `<path d="${sweep}" fill="${F}"/>${topGloss}`
                };
            case 'bun':
                return {
                    back: `<circle cx="100" cy="20" r="18" fill="${F}"/>
                        <ellipse cx="93" cy="13" rx="7" ry="4" fill="#fff" opacity=".3"/>`,
                    front: `<path d="${sweep}" fill="${F}"/>${topGloss}`
                };
            case 'curly':
                return {
                    back: `<g fill="${F}"><circle cx="46" cy="70" r="20"/><circle cx="58" cy="42" r="21"/><circle cx="84" cy="28" r="21"/>
                        <circle cx="116" cy="28" r="21"/><circle cx="142" cy="42" r="21"/><circle cx="154" cy="70" r="20"/>
                        <circle cx="42" cy="98" r="14"/><circle cx="158" cy="98" r="14"/></g>`,
                    front: `<path d="M48 74 C50 44 76 32 100 32 C124 32 150 44 152 74 C130 52 70 52 48 74 Z" fill="${F}"/>
                        <g fill="${F}"><circle cx="66" cy="60" r="15"/><circle cx="86" cy="50" r="15"/><circle cx="110" cy="48" r="15"/>
                        <circle cx="132" cy="56" r="15"/><circle cx="148" cy="72" r="11"/><circle cx="50" cy="76" r="11"/></g>
                        <ellipse cx="80" cy="44" rx="7" ry="3.5" fill="#fff" opacity=".28"/>`
                };
            case 'mohawk':
                return {
                    back: '',
                    front: `<path d="M46 80 C48 50 72 36 100 34 C128 36 152 50 154 80 C140 60 120 54 100 54 C80 54 60 60 46 80 Z" fill="${F}" opacity=".45"/>
                        <path d="M80 58 C76 32 84 8 100 6 C116 8 124 32 120 58 C110 50 90 50 80 58 Z" fill="${F}"/>
                        <path d="M96 14 Q92 32 94 48" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="5" stroke-linecap="round"/>`
                };
            case 'bang':
                return {
                    back: `<path d="M38 92 C28 40 64 16 100 16 C136 16 172 40 162 92 L164 128 C152 138 142 132 138 122 L62 122 C58 132 48 138 36 128 Z" fill="${F}"/>`,
                    front: `<path d="M41 92 C34 52 62 22 100 22 C138 22 166 52 159 92 C157 82 154 76 150 72 Q140 88 126 74 Q114 90 102 74 Q90 90 78 74 Q66 88 54 72 C48 76 44 84 41 92 Z" fill="${F}"/>${topGloss}`
                };
            default: // short
                return { back: '', front: `<path d="${sweep}" fill="${F}"/>${topGloss}` };
        }
    }

    function funkoEyesSvg(cfg) {
        const hl = (x, y) => `<circle cx="${x - 2.4}" cy="${y - 3.6}" r="2.7" fill="#fff"/><circle cx="${x + 2.6}" cy="${y + 3.8}" r="1.3" fill="#fff" opacity=".8"/>`;
        const classic = (x) => `<ellipse cx="${x}" cy="94" rx="6.5" ry="8.5" fill="url(#fke)"/>${hl(x, 94)}`;
        const arc = (x) => `<path d="M${x - 9} 97 Q${x} 85 ${x + 9} 97" stroke="#1a1a1a" stroke-width="4" fill="none" stroke-linecap="round"/>`;
        switch (cfg.eyes) {
            case 'big': {
                const big = (x) => `<ellipse cx="${x}" cy="94" rx="11" ry="13" fill="#fff"/>
                    <ellipse cx="${x}" cy="96" rx="7.6" ry="9.6" fill="url(#fki)"/>
                    <ellipse cx="${x}" cy="96" rx="3.8" ry="5" fill="#0b0d12"/>
                    ${hl(x, 95)}
                    <path d="M${x - 11} 91 Q${x} 78 ${x + 11} 91" stroke="#1a1a1a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
                return big(77) + big(123);
            }
            case 'happy':
                return arc(77) + arc(123);
            case 'wink':
                return classic(77) + arc(123);
            default:
                return classic(77) + classic(123);
        }
    }

    function funkoBodySvg(cfg, skin) {
        const o = cfg.outfitColor;
        const od = fkDark(o, .28);
        const sd = fkDark(skin, .16);
        const isDress = cfg.outfit === 'dress';
        const armLong = cfg.outfit === 'hoodie' || cfg.outfit === 'suit';
        const pants = cfg.outfit === 'suit' ? '#1b2230' : '#3b4a6b';
        const shoe = isDress ? od : '#23262e';
        let s = '';

        // pernas + sapatos
        if (isDress) {
            s += `<rect x="82" y="170" width="13" height="17" rx="6" fill="url(#fksk)"/>
                <rect x="105" y="170" width="13" height="17" rx="6" fill="url(#fksk)"/>`;
        } else {
            s += `<rect x="82" y="166" width="13" height="21" rx="6" fill="${pants}"/>
                <rect x="105" y="166" width="13" height="21" rx="6" fill="${pants}"/>
                <rect x="84" y="168" width="3" height="14" rx="1.5" fill="#fff" opacity=".12"/>
                <rect x="107" y="168" width="3" height="14" rx="1.5" fill="#fff" opacity=".12"/>`;
        }
        s += `<ellipse cx="88" cy="187" rx="13" ry="6.5" fill="${shoe}"/>
            <ellipse cx="112" cy="187" rx="13" ry="6.5" fill="${shoe}"/>
            <ellipse cx="84" cy="184.5" rx="6" ry="2" fill="#fff" opacity=".22"/>
            <ellipse cx="108" cy="184.5" rx="6" ry="2" fill="#fff" opacity=".22"/>`;

        // bracos + maos
        [-1, 1].forEach(sx => {
            const x1 = 100 + sx * 20, y1 = 142, x2 = 100 + sx * 33, y2 = 164;
            if (armLong) {
                s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${fkDark(o, .1)}" stroke-width="13" stroke-linecap="round"/>`;
            } else {
                s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${sd}" stroke-width="11" stroke-linecap="round"/>
                    <line x1="${x1}" y1="${y1}" x2="${100 + sx * 26}" y2="152" stroke="${fkDark(o, .08)}" stroke-width="14" stroke-linecap="round"/>`;
            }
            s += `<circle cx="${100 + sx * 35}" cy="168" r="7.5" fill="url(#fksk)"/>`;
        });

        // tronco
        s += `<rect x="76" y="130" width="48" height="${isDress ? 34 : 46}" rx="16" fill="url(#fko)"/>`;

        if (cfg.outfit === 'hoodie') {
            s += `<path d="M64 132 C66 120 134 120 136 132 C138 146 120 148 100 148 C80 148 62 146 64 132 Z" fill="${od}"/>
                <ellipse cx="100" cy="137" rx="14" ry="8" fill="${fkDark(o, .55)}"/>
                <path d="M85 160 L115 160 L119 174 L81 174 Z" fill="${od}" opacity=".55"/>
                <line x1="93" y1="140" x2="92" y2="154" stroke="#f5f5f5" stroke-width="2.6" stroke-linecap="round"/>
                <line x1="107" y1="140" x2="108" y2="154" stroke="#f5f5f5" stroke-width="2.6" stroke-linecap="round"/>`;
        } else if (cfg.outfit === 'dress') {
            s += `<path d="M88 131 Q100 146 112 131 Z" fill="${sd}"/>
                <path d="M77 158 L123 158 L136 181 Q100 190 64 181 Z" fill="url(#fko)"/>
                <rect x="76" y="154" width="48" height="6" rx="3" fill="${od}"/>
                <path d="M66 180 Q100 188 134 180" stroke="#fff" stroke-opacity=".28" stroke-width="2" fill="none"/>`;
        } else if (cfg.outfit === 'suit') {
            s += `<path d="M90 131 L110 131 L100 162 Z" fill="#f3f4f6"/>
                <path d="M90 131 L82 152 L97 162" stroke="${od}" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
                <path d="M110 131 L118 152 L103 162" stroke="${od}" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
                <path d="M97 138 L103 138 L105 158 L100 164 L95 158 Z" fill="#b91c1c"/>`;
        } else {
            s += `<path d="M88 131 Q100 146 112 131 Z" fill="${sd}"/>
                <path d="M88 131 Q100 146 112 131" stroke="${od}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
        }
        // brilho do tronco (efeito 3D)
        s += `<ellipse cx="88" cy="146" rx="7" ry="12" fill="#fff" opacity=".15" transform="rotate(10 88 146)"/>`;
        return s;
    }

    function funkoFaceParts(id) {
        const temples = (c, w) => `<path d="M62 89 L47 85 M138 89 L153 85" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
        const bridge = (c, w) => `<path d="M92 91 Q100 86 108 91" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
        const gloss = (x) => `<path d="M${x - 10} 87 Q${x - 6} 82 ${x} 82" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
        const heart = (x) => `M${x} 108 C${x - 5} 103 ${x - 17} 97 ${x - 17} 87 C${x - 17} 79 ${x - 8} 76 ${x} 83 C${x + 8} 76 ${x + 17} 79 ${x + 17} 87 C${x + 17} 97 ${x + 5} 103 ${x} 108 Z`;
        switch (id) {
            case 'glasses':
                return { defs: '', body: `
                    <circle cx="77" cy="94" r="15.5" fill="rgba(190,225,255,.16)" stroke="#1f2937" stroke-width="3"/>
                    <circle cx="123" cy="94" r="15.5" fill="rgba(190,225,255,.16)" stroke="#1f2937" stroke-width="3"/>
                    ${bridge('#1f2937', 3)}${temples('#1f2937', 3)}${gloss(77)}${gloss(123)}` };
            case 'sunglasses':
                return {
                    defs: `<linearGradient id="fkgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b5563"/><stop offset="1" stop-color="#05070a"/></linearGradient>`,
                    body: `<path d="M59 85 Q77 80 94 85 Q95 106 78 109 Q60 106 59 85 Z" fill="url(#fkgs)" stroke="#111827" stroke-width="2.6"/>
                        <path d="M106 85 Q123 80 141 85 Q140 106 122 109 Q105 106 106 85 Z" fill="url(#fkgs)" stroke="#111827" stroke-width="2.6"/>
                        <path d="M94 86 Q100 83 106 86" stroke="#111827" stroke-width="2.6" fill="none"/>
                        ${temples('#111827', 3)}
                        <path d="M64 90 L74 88 M111 90 L121 88" stroke="#fff" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>`
                };
            case 'round':
                return { defs: '', body: `
                    <circle cx="77" cy="94" r="13" fill="rgba(255,226,160,.14)" stroke="#c58a00" stroke-width="2.6"/>
                    <circle cx="123" cy="94" r="13" fill="rgba(255,226,160,.14)" stroke="#c58a00" stroke-width="2.6"/>
                    <path d="M90 92 Q100 86 110 92" stroke="#c58a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>
                    <path d="M64 91 L47 85 M136 91 L153 85" stroke="#c58a00" stroke-width="2.4" stroke-linecap="round"/>
                    ${gloss(77)}${gloss(123)}` };
            case 'heart':
                return {
                    defs: `<linearGradient id="fkgh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fab"/><stop offset="1" stop-color="#e11d48"/></linearGradient>`,
                    body: `<path d="${heart(77)}" fill="url(#fkgh)" fill-opacity=".82" stroke="#9f1239" stroke-width="2.4" stroke-linejoin="round"/>
                        <path d="${heart(123)}" fill="url(#fkgh)" fill-opacity=".82" stroke="#9f1239" stroke-width="2.4" stroke-linejoin="round"/>
                        <path d="M94 88 Q100 84 106 88" stroke="#9f1239" stroke-width="2.4" fill="none"/>
                        <path d="M60 88 L47 85 M140 88 L153 85" stroke="#9f1239" stroke-width="2.6" stroke-linecap="round"/>
                        <ellipse cx="69" cy="86" rx="4" ry="2.2" fill="#fff" opacity=".6"/><ellipse cx="115" cy="86" rx="4" ry="2.2" fill="#fff" opacity=".6"/>`
                };
            case 'party':
                return {
                    defs: `<linearGradient id="fkgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".55" stop-color="#f5c518"/><stop offset="1" stop-color="#d97706"/></linearGradient>`,
                    body: `<polygon points="${fkStarPoints(77, 94, 19, 9)}" fill="url(#fkgp)" fill-opacity=".85" stroke="#a16207" stroke-width="2" stroke-linejoin="round"/>
                        <polygon points="${fkStarPoints(123, 94, 19, 9)}" fill="url(#fkgp)" fill-opacity=".85" stroke="#a16207" stroke-width="2" stroke-linejoin="round"/>
                        <path d="M94 92 Q100 88 106 92" stroke="#a16207" stroke-width="2.4" fill="none"/>
                        <path d="M59 90 L47 85 M141 90 L153 85" stroke="#a16207" stroke-width="2.6" stroke-linecap="round"/>
                        <circle cx="72" cy="88" r="2" fill="#fff" opacity=".8"/><circle cx="118" cy="88" r="2" fill="#fff" opacity=".8"/>`
                };
            case 'cyber':
                return {
                    defs: `<linearGradient id="fkgc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset=".5" stop-color="#6366f1"/><stop offset="1" stop-color="#d946ef"/></linearGradient>`,
                    body: `<path d="M55 84 Q100 75 145 84 L142 103 Q100 111 58 103 Z" fill="url(#fkgc)" fill-opacity=".85" stroke="#1e1b4b" stroke-width="2.6" stroke-linejoin="round"/>
                        <path d="M64 89 Q100 82 136 89" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" fill="none" stroke-linecap="round"/>
                        <path d="M55 86 L46 84 M145 86 L154 84" stroke="#1e1b4b" stroke-width="3" stroke-linecap="round"/>`
                };
            default:
                return { defs: '', body: '' };
        }
    }

    function funkoHeadParts(id) {
        switch (id) {
            case 'hat':
                return {
                    defs: `<linearGradient id="fkht" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#a47c5b"/><stop offset=".5" stop-color="#7a5a40"/><stop offset="1" stop-color="#4a3626"/></linearGradient>`,
                    body: `<ellipse cx="100" cy="70" rx="90" ry="13" fill="#5b4330"/>
                        <ellipse cx="100" cy="67" rx="84" ry="9" fill="url(#fkht)"/>
                        <path d="M40 65 C34 20 66 2 100 2 C134 2 166 20 160 65 Z" fill="url(#fkht)"/>
                        <path d="M84 6 Q100 22 116 6" stroke="#3a2a1d" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>
                        <path d="M40 50 Q100 59 160 50 L160 65 Q100 74 40 65 Z" fill="#1f1a17"/>
                        <path d="M64 38 Q74 16 94 10" stroke="#fff" stroke-opacity=".3" stroke-width="5" fill="none" stroke-linecap="round"/>`
                };
            case 'cap':
                return {
                    defs: `<linearGradient id="fkc" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ff8a80"/><stop offset=".5" stop-color="#ef5350"/><stop offset="1" stop-color="#b71c1c"/></linearGradient>`,
                    body: `<path d="M45 68 C44 34 72 18 100 18 C128 18 156 34 155 68 Z" fill="url(#fkc)"/>
                        <path d="M100 18 L100 66" stroke="#7f1010" stroke-opacity=".35" stroke-width="1.6"/>
                        <circle cx="100" cy="18" r="4" fill="#b71c1c"/>
                        <path d="M62 40 Q78 26 96 24" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/>
                        <ellipse cx="100" cy="80" rx="44" ry="5" fill="#000" opacity=".16"/>
                        <path d="M50 66 C72 58 128 58 150 66 C152 74 124 78 100 78 C76 78 48 74 50 66 Z" fill="#c62828"/>
                        <path d="M62 66 Q100 60 138 66" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none"/>`
                };
            case 'bow':
                return {
                    defs: `<linearGradient id="fkp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f9a8d4"/><stop offset=".5" stop-color="#ec4899"/><stop offset="1" stop-color="#9d174d"/></linearGradient>`,
                    body: `<path d="M136 42 C116 22 106 36 112 48 C116 56 130 50 136 42 Z" fill="url(#fkp)"/>
                        <path d="M136 42 C156 22 166 36 160 48 C156 56 142 50 136 42 Z" fill="url(#fkp)"/>
                        <circle cx="136" cy="42" r="6.5" fill="#be185d"/>
                        <ellipse cx="121" cy="37" rx="5" ry="2.6" fill="#fff" opacity=".4" transform="rotate(-25 121 37)"/>
                        <ellipse cx="151" cy="37" rx="5" ry="2.6" fill="#fff" opacity=".4" transform="rotate(25 151 37)"/>`
                };
            case 'headphones':
                return {
                    defs: `<linearGradient id="fkm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b7280"/><stop offset=".5" stop-color="#374151"/><stop offset="1" stop-color="#111827"/></linearGradient>`,
                    body: `<path d="M44 92 C38 0 162 0 156 92" fill="none" stroke="#2d3340" stroke-width="8" stroke-linecap="round"/>
                        <path d="M50 70 C58 24 142 24 150 70" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2.4" stroke-linecap="round"/>
                        <rect x="35" y="76" width="18" height="36" rx="8" fill="url(#fkm)"/>
                        <rect x="147" y="76" width="18" height="36" rx="8" fill="url(#fkm)"/>
                        <rect x="39" y="81" width="4" height="20" rx="2" fill="#fff" opacity=".22"/>
                        <rect x="151" y="81" width="4" height="20" rx="2" fill="#fff" opacity=".22"/>`
                };
            case 'star':
                return {
                    defs: `<linearGradient id="fkg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset=".5" stop-color="#f5c518"/><stop offset="1" stop-color="#c58a00"/></linearGradient>`,
                    body: `<polygon points="${fkStarPoints(142, 50, 15, 6.5)}" fill="url(#fkg)" stroke="#b07800" stroke-width="1.2" stroke-linejoin="round"/>
                        <circle cx="138" cy="45" r="2" fill="#fff" opacity=".7"/>`
                };
            default:
                return { defs: '', body: '' };
        }
    }

    function buildFunkoSvg(cfg) {
        const c = normalizeFunkoAccessories(Object.assign(defaultFunkoConfig(), cfg || {}));
        c.hairColor = fkColor(c.hairColor, FUNKO_HAIR_COLORS[0]);
        c.outfitColor = fkColor(c.outfitColor, FUNKO_OUTFIT_COLORS[0]);
        const skinIdx = Math.max(0, Math.min(FUNKO_SKINS.length - 1, Number(c.skin) || 0));
        const skin = FUNKO_SKINS[skinIdx];
        const meta = encodeURIComponent(JSON.stringify({
            v: 2, skin: c.skin, hair: c.hair, hairColor: c.hairColor, eyes: c.eyes,
            outfit: c.outfit, outfitColor: c.outfitColor, head: c.head, face: c.face
        }));
        const hair = funkoHairParts(c);
        const face = funkoFaceParts(c.face);
        const head = funkoHeadParts(c.head);
        const acc = { defs: face.defs + head.defs, body: face.body + head.body };
        const browC = c.hair === 'bald' ? fkDark(skin, .4) : fkDark(c.hairColor, .1);
        const brows = c.hair === 'bang' ? '' :
            `<path d="M66 80 Q77 73 88 78" stroke="${browC}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
             <path d="M112 78 Q123 73 134 80" stroke="${browC}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
        const defs = `<defs>
            <radialGradient id="fksk" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${fkLight(skin, .3)}"/><stop offset=".5" stop-color="${skin}"/><stop offset="1" stop-color="${fkDark(skin, .2)}"/></radialGradient>
            <linearGradient id="fko" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${fkLight(c.outfitColor, .25)}"/><stop offset=".5" stop-color="${c.outfitColor}"/><stop offset="1" stop-color="${fkDark(c.outfitColor, .28)}"/></linearGradient>
            <linearGradient id="fkh" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${fkLight(c.hairColor, .24)}"/><stop offset=".5" stop-color="${c.hairColor}"/><stop offset="1" stop-color="${fkDark(c.hairColor, .28)}"/></linearGradient>
            <radialGradient id="fke" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#4a4f5c"/><stop offset="1" stop-color="#0b0d12"/></radialGradient>
            <radialGradient id="fki" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#9a6a34"/><stop offset="1" stop-color="#3b2412"/></radialGradient>
            <radialGradient id="fkb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6b7a" stop-opacity=".55"/><stop offset="1" stop-color="#ff6b7a" stop-opacity="0"/></radialGradient>
            <radialGradient id="fks" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
            ${acc.defs}
        </defs>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" data-funko="${meta}">
            ${defs}
            <ellipse cx="100" cy="191" rx="48" ry="7" fill="url(#fks)"/>
            ${hair.back}
            ${funkoBodySvg(c, skin)}
            <ellipse cx="100" cy="137" rx="28" ry="6" fill="#000" opacity=".2"/>
            <ellipse cx="45" cy="90" rx="7.5" ry="10" fill="url(#fksk)"/>
            <ellipse cx="155" cy="90" rx="7.5" ry="10" fill="url(#fksk)"/>
            <ellipse cx="100" cy="84" rx="56" ry="51" fill="url(#fksk)"/>
            <ellipse cx="74" cy="52" rx="16" ry="8" fill="#fff" opacity=".2" transform="rotate(-28 74 52)"/>
            <ellipse cx="64" cy="110" rx="13" ry="8.5" fill="url(#fkb)"/>
            <ellipse cx="136" cy="110" rx="13" ry="8.5" fill="url(#fkb)"/>
            ${funkoEyesSvg(c)}
            <path d="M97 106 Q100 109 103 106" stroke="${fkDark(skin, .32)}" stroke-opacity=".7" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            <path d="M91 114 Q100 124 109 114" stroke="#8a3a32" stroke-width="3.2" fill="none" stroke-linecap="round"/>
            ${hair.front}
            ${brows}
            ${acc.body}
        </svg>`;
    }

    function funkoToDataUrl(cfg) {
        const svg = buildFunkoSvg(cfg);
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function parseFunkoConfig(avatar) {
        if (!avatar || typeof avatar !== 'string') return null;
        try {
            let svg = avatar;
            if (avatar.startsWith('data:image/svg+xml')) {
                const comma = avatar.indexOf(',');
                const payload = avatar.slice(comma + 1);
                svg = avatar.includes(';base64,')
                    ? atob(payload)
                    : decodeURIComponent(payload);
            } else if (!avatar.includes('<svg')) {
                return null;
            }
            const m = svg.match(/data-funko="([^"]+)"/);
            if (!m) return null;
            const cfg = JSON.parse(decodeURIComponent(m[1]));
            return normalizeFunkoAccessories(Object.assign(defaultFunkoConfig(), cfg));
        } catch (e) {
            return null;
        }
    }

    function compressImageFile(file, maxSide) {
        return new Promise((resolve, reject) => {
            if (!file || !String(file.type || '').startsWith('image/')) {
                reject(new Error('Arquivo de imagem inválido.'));
                return;
            }
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Imagem corrompida.'));
                img.onload = () => {
                    const side = maxSide || 192;
                    const scale = Math.min(1, side / Math.max(img.width, img.height));
                    const w = Math.max(1, Math.round(img.width * scale));
                    const h = Math.max(1, Math.round(img.height * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = side;
                    canvas.height = side;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#1a1d24';
                    ctx.fillRect(0, 0, side, side);
                    const x = Math.round((side - w) / 2);
                    const y = Math.round((side - h) / 2);
                    ctx.drawImage(img, x, y, w, h);
                    let q = 0.78;
                    let out = canvas.toDataURL('image/jpeg', q);
                    while (out.length > 140000 && q > 0.45) {
                        q -= 0.08;
                        out = canvas.toDataURL('image/jpeg', q);
                    }
                    if (out.length > 160000) {
                        reject(new Error('Imagem muito grande. Tente outra foto.'));
                        return;
                    }
                    resolve(out);
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }
    function syncMemberAvatarPreview() {
        const mem = state.memForm;
        const box = $('#member-avatar-preview');
        const clearBtn = $('#btn-member-avatar-clear');
        if (!box) return;
        box.innerHTML = memberAvatarHTML({
            name: mem.name, icon: mem.icon, color: mem.color, avatar: mem.avatar
        }, 34);
        if (clearBtn) clearBtn.hidden = !isAvatarDataUrl(mem.avatar);
    }

    function renderFunkoPreview() {
        const box = $('#funko-preview');
        if (!box) return;
        box.innerHTML = buildFunkoSvg(state.funkoForm);
    }

    function renderFunkoOptions() {
        const root = $('#funko-options');
        if (!root) return;
        const cfg = state.funkoForm;
        const group = (label, html) =>
            `<div class="funko-group"><div class="funko-group-label">${label}</div><div class="funko-chip-row">${html}</div></div>`;

        const skins = FUNKO_SKINS.map((c, i) =>
            `<button type="button" class="funko-swatch ${cfg.skin === i ? 'active' : ''}" data-funko-field="skin" data-funko-value="${i}" style="background:${c}" aria-label="Tom de pele ${i + 1}"></button>`
        ).join('');
        const hairs = FUNKO_HAIRS.map(h =>
            `<button type="button" class="funko-chip ${cfg.hair === h.id ? 'active' : ''}" data-funko-field="hair" data-funko-value="${h.id}">${h.label}</button>`
        ).join('');
        const hairColors = FUNKO_HAIR_COLORS.map(c =>
            `<button type="button" class="funko-swatch ${cfg.hairColor === c ? 'active' : ''}" data-funko-field="hairColor" data-funko-value="${c}" style="background:${c}" aria-label="Cor do cabelo"></button>`
        ).join('');
        const eyes = FUNKO_EYES.map(e =>
            `<button type="button" class="funko-chip ${cfg.eyes === e.id ? 'active' : ''}" data-funko-field="eyes" data-funko-value="${e.id}">${e.label}</button>`
        ).join('');
        const outfits = FUNKO_OUTFITS.map(o =>
            `<button type="button" class="funko-chip ${cfg.outfit === o.id ? 'active' : ''}" data-funko-field="outfit" data-funko-value="${o.id}">${o.label}</button>`
        ).join('');
        const outfitColors = FUNKO_OUTFIT_COLORS.map(c =>
            `<button type="button" class="funko-swatch ${cfg.outfitColor === c ? 'active' : ''}" data-funko-field="outfitColor" data-funko-value="${c}" style="background:${c}" aria-label="Cor da roupa"></button>`
        ).join('');
        const owned = ownedShopCodes(state.memForm && state.memForm.id);
        const accChips = (list, field) => list.map(a => {
            const locked = a.shop && !owned.has(a.shop);
            return `<button type="button" class="funko-chip ${cfg[field] === a.id ? 'active' : ''} ${locked ? 'locked' : ''}"
                data-funko-field="${field}" data-funko-value="${a.id}" ${locked ? 'data-funko-locked="1"' : ''}>${locked ? '🔒 ' : ''}${a.label}</button>`;
        }).join('');

        root.innerHTML =
            group('Pele', skins) +
            group('Cabelo', hairs) +
            group('Cor do cabelo', hairColors) +
            group('Olhos', eyes) +
            group('Roupa', outfits) +
            group('Cor da roupa', outfitColors) +
            group('Acessório da cabeça', accChips(FUNKO_HEAD_ACC, 'head')) +
            group('Óculos', accChips(FUNKO_FACE_ACC, 'face'));
    }

    /** Codigos de itens da lojinha que o membro ja comprou. */
    function ownedShopCodes(memberId) {
        if (!memberId || !window.FinDB || !FinDB.game) return new Set();
        try { return new Set(FinDB.game.inventoryList(memberId).map(i => i.reward_code)); }
        catch (e) { return new Set(); }
    }

    /** Coloca (ou tira, com 'none') um acessorio no avatar bonequinho do membro. */
    async function setMemberFunkoAccessory(member, area, accId) {
        if (!member) throw new Error('Selecione um membro.');
        const owner = state.memberLinks && state.memberLinks[member.id];
        if (owner && (!state.user || owner !== state.user.id)) {
            throw new Error('Só o dono deste perfil pode mudar o avatar.');
        }
        let cfg = parseFunkoConfig(member.avatar);
        if (!cfg) {
            if (isAvatarDataUrl(member.avatar)) throw new Error('Este membro usa foto. Crie um bonequinho no perfil para usar acessórios.');
            cfg = defaultFunkoConfig(member.color);
        }
        cfg[area] = accId;
        await FinDB.members.update(member.id, {
            name: member.name, icon: member.icon, color: member.color, avatar: funkoToDataUrl(cfg)
        });
    }

    function openFunkoBuilder() {
        const existing = parseFunkoConfig(state.memForm.avatar);
        state.funkoForm = existing || defaultFunkoConfig(state.memForm.color);
        renderFunkoPreview();
        renderFunkoOptions();
        openSheet('sheet-funko');
    }

    function applyFunkoSelection() {
        state.memForm.avatar = funkoToDataUrl(state.funkoForm);
        syncMemberAvatarPreview();
        closeSheet('sheet-funko');
        toast('Avatar pronto!');
    }

    function toast(msg) {
        const el = $('#toast');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function confirmAction(title, msg) {
        return new Promise((resolve) => {
            $('#confirm-title').textContent = title;
            $('#confirm-msg').textContent = msg || '';
            openSheet('sheet-confirm');
            const ok = $('#btn-confirm-ok');
            const sheet = $('#sheet-confirm');
            let settled = false;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                ok.removeEventListener('click', onOk);
                sheet.removeEventListener('sheet-closed', onClosed);
                resolve(value);
            };
            const onOk = () => {
                finish(true);
                closeSheet('sheet-confirm');
            };
            const onClosed = () => finish(false);
            ok.addEventListener('click', onOk);
            sheet.addEventListener('sheet-closed', onClosed);
        });
    }

    // ============== Estado em memória ==============
    const state = {
        currentScreen: 'home',
        // tab dashboard
        homeTab: 'expense',
        // categories tab
        catTab: 'expense',
        // tx form
        txForm: {
            id: null,
            type: 'expense',
            amount: 0,
            payerId: null,
            accountId: null,
            categoryId: null,
            date: isoDate(new Date()),
            comment: '',
            tags: [],
            splitMode: 'none', // 'none' | 'equal' | 'percent'
            splits: [], // [{memberId, share, percent, checked}]
            creditCardId: null,
            installmentCount: 1,
            installmentGroupId: null,
            installmentNumber: null,
            purchaseDate: null
        },
        // category form
        catForm: { id: null, name: '', type: 'expense', icon: 'help', color: '#78d68c', budget: null },
        // member form (perfil da família)
        memForm: { id: null, name: '', icon: 'user', color: '#78d68c', avatar: null, kind: 'adult', allowanceAmount: null, allowanceDay: null },
        funkoForm: null,
        // bank account form
        bankForm: {
            id: null, name: '', memberId: null, icon: 'bank', color: '#78d68c',
            kind: 'bank', parentAccountId: null, assetType: 'piggy',
            initialBalance: '', initialBalanceDate: ''
        },
        memberFormReturnTo: 'families', // 'families' | 'account-form'
        playTab: 'board',
        // orcamento pessoal: form { income, visibility, items:[{categoryId, percent}] }
        pbForm: { income: '', visibility: 'private', items: [], isEdit: false },
        pbOfflineUserId: null,
        playRewardMemberId: null,
        goalContributeId: null,
        // credit card form
        cardForm: { id: null, name: '', dueDay: 15, closingDay: 11, color: '#3d5afe', memberIds: [] },
        // dashboard period
        period: 'month',
        periodAnchor: new Date(), // ponto de referência para nav anterior/próximo
        periodCustom: null, // {from, to}
        accountFilterId: 'total', // 'total' or memberId — filtro do header por membro
        hideBalance: false,
        // tx list filters
        txFilter: { type: 'all', memberId: '', from: '', to: '' },
        // calendário do formulário de tx (mês visível)
        calView: new Date(),
        // transferência em edição (sheet)
        transferEditId: null
    };

    // estado global de auth
    state.user = null;
    state.serverFamilies = [];
    state.currentFamily = null;

    // ============== Boot ==============
    const settle = (p) => p.then(value => ({ value }), error => ({ error }));

    async function boot() {
        try {
            initTheme();
            // Roteamento por URL (convite / magic link)
            const route = parseRouteFromUrl();
            // Valida a sessao em paralelo com o carregamento do sql.js/IndexedDB.
            const mePromise = route.kind === 'home' ? settle(FinAuth.me()) : null;
            await FinDB.init();
            wireAuthEvents();
            setupSyncDot();

            if (route.kind === 'invite') {
                await handleInviteRoute(route.token);
                hideLoadingOverlay();
                return;
            }
            if (route.kind === 'magic') {
                await handleMagicRoute(route.token);
                return;
            }

            // Tenta sessao existente
            await tryAutoLogin(mePromise);
        } catch (e) {
            console.error(e);
            $('#loading-text').textContent = 'Erro ao carregar: ' + (e.message || e);
        }
    }

    function parseRouteFromUrl() {
        const p = location.pathname;
        let m = p.match(/^\/invite\/([^/]+)\/?$/);
        if (m) return { kind: 'invite', token: decodeURIComponent(m[1]) };
        m = p.match(/^\/auth\/magic\/([^/]+)\/?$/);
        if (m) return { kind: 'magic', token: decodeURIComponent(m[1]) };
        return { kind: 'home' };
    }

    function hideLoadingOverlay() {
        const o = $('#loading-overlay');
        if (!o) return;
        o.classList.add('hide');
        setTimeout(() => o.remove(), 400);
    }

    async function tryAutoLogin(mePromise) {
        // Se este aparelho ja tem os dados da familia, mostra na hora; a sessao e o
        // pull sao confirmados logo em seguida (revalidateCachedSession).
        const cached = await openCachedSession();
        const cachedUserId = cached ? state.user.id : null;
        const { value: me, error: e } = await mePromise;
        if (me) {
            state.user = me.user;
            if (cached) await revalidateCachedSession(me.families, cachedUserId);
            else await onLoggedIn(me.families);
            return;
        }
        if (e && e.status === 401) {
            await forgetCachedSession();
            showAuthScreen();
            hideLoadingOverlay();
            return;
        }
        console.error(e);
        if (cached) {
            toast('Sem conexão — modo offline.');
            window.addEventListener('online', async () => {
                const r = await settle(FinAuth.me());
                if (r.value) {
                    state.user = r.value.user;
                    await revalidateCachedSession(r.value.families, cachedUserId);
                } else if (r.error && r.error.status === 401) {
                    await forgetCachedSession();
                    showAuthScreen();
                }
            }, { once: true });
            return;
        }
        // sem rede? deixa entrar com a ultima familia local que tinha
        const localId = await FinDB.getCurrentFamilyId();
        if (localId) {
            try {
                state.pbOfflineUserId = (await FinDB.getAppSetting('lastUserId')) || null;
                FinDB.setCurrentUser(state.pbOfflineUserId);
            } catch {}
            const localFam = await FinDB.getFamily(localId);
            await FinDB.openFamily(localId, { name: localFam && localFam.name });
            state.serverFamilies = (await FinDB.listFamilies()).map(localFamilyToServer);
            state.currentFamily = state.serverFamilies.find(f => f.id === localId) || null;
            await showHomeFromLocal();
            toast('Sem conexão — modo offline.');
            return;
        }
        showAuthScreen();
        hideLoadingOverlay();
    }

    const localFamilyToServer = (f) => ({
        id: f.id, name: f.name, role: f.role || 'member', member_id: f.memberId || null, owner_id: f.ownerId
    });

    /**
     * Abre a familia atual direto do IndexedDB, sem esperar a rede. So vale se o ultimo
     * usuario nao saiu (lastUser) e a familia ja foi sincronizada neste aparelho.
     */
    async function openCachedSession() {
        const user = await FinDB.getAppSetting('lastUser');
        const famId = await FinDB.getCurrentFamilyId();
        if (!user || !user.id || !famId || !(await FinDB.hasFamilyDb(famId))) return false;
        const fam = await FinDB.getFamily(famId);
        if (!fam) return false;
        state.user = user;
        FinDB.setCurrentUser(user.id);
        await FinDB.openFamily(famId, { name: fam.name, role: fam.role });
        state.serverFamilies = (await FinDB.listFamilies()).map(localFamilyToServer);
        state.currentFamily = state.serverFamilies.find(f => f.id === famId) || null;
        await showHomeFromLocal();
        return true;
    }

    /** Depois de abrir com dados locais: confirma usuario/familia com o servidor e sincroniza. */
    async function revalidateCachedSession(serverFamilies, cachedUserId) {
        const curId = state.currentFamily && state.currentFamily.id;
        const fresh = (serverFamilies || []).find(f => f.id === curId);
        if (!fresh || cachedUserId !== state.user.id) {
            // outra conta ou saiu da familia: refaz o login do zero
            showLoadingOverlay('Carregando dados...');
            await onLoggedIn(serverFamilies);
            return;
        }
        await rememberUser();
        await reconcileFamiliesFromServer(serverFamilies);
        state.serverFamilies = serverFamilies;
        state.currentFamily = fresh;
        const applied = await pullAndSettle(curId);
        if (applied) renderAll(); else renderDrawerFamily();
        startBackgroundSync();
    }

    async function rememberUser() {
        // dados pessoais (orcamento pessoal) so sincronizam/aparecem para o usuario logado
        if (!state.user || !state.user.id) return;
        FinDB.setCurrentUser(state.user.id);
        try {
            await FinDB.setAppSetting('lastUserId', state.user.id);
            const { id, email, displayName } = state.user;
            await FinDB.setAppSetting('lastUser', { id, email, displayName });
        } catch {}
    }

    /** Sem isso, o proximo boot abriria os dados locais antes de saber que a sessao acabou. */
    async function forgetCachedSession() {
        state.user = null;
        FinDB.setCurrentUser(null);
        try { await FinDB.setAppSetting('lastUser', null); } catch {}
    }

    async function showHomeFromLocal() {
        state.hideBalance = !!(await FinDB.getAppSetting('hideBalance'));
        $('#toggle-hide-balance').checked = state.hideBalance;
        await wireGlobalEventsOnce();
        renderBoot();
        showScreen('home');
        hideLoadingOverlay();
    }

    /** Pull + tarefas que dependem dele. Retorna quantas mudancas vieram do servidor. */
    async function pullAndSettle(familyId) {
        let applied = 0;
        try {
            const pull = await FinDB.sync.pull(familyId);
            if (pull && pull.ok) {
                applied = pull.applied || 0;
                // se a familia esta nova e ainda sem categorias mesmo apos pull, semeia padroes
                await FinDB.seedDefaultsIfEmpty();
                try { await FinDB.transfers.backfillTx(); } catch (e) { console.warn(e); }
            }
        } catch (e) { console.warn('pull falhou', e); }
        // apuracao de premios so depois do pull, para nao pagar duas vezes
        await runPersonalBudgetRewards();
        const before = getMyMember();
        autoLinkMyMember()
            .then(async (m) => {
                const linksChanged = await refreshMemberLinks();
                if (linksChanged || (m && (!before || before.id !== m.id))) renderAll();
            })
            .catch((e) => console.warn(e));
        return applied;
    }

    async function onLoggedIn(serverFamilies) {
        await rememberUser();
        // sincroniza registry local com lista do servidor
        await reconcileFamiliesFromServer(serverFamilies || []);
        state.serverFamilies = serverFamilies || [];

        // se nao tem nenhuma familia, oferece criar
        if (!state.serverFamilies.length) {
            await wireGlobalEventsOnce();
            showScreen('families');
            await renderFamiliesScreen();
            openFamilyCreateSheet();
            hideLoadingOverlay();
            return;
        }

        // escolhe familia atual: a do localStorage se ainda valida, senao a primeira
        let currentId = await FinDB.getCurrentFamilyId();
        if (!currentId || !state.serverFamilies.find(f => f.id === currentId)) {
            currentId = state.serverFamilies[0].id;
        }

        const fam = state.serverFamilies.find(f => f.id === currentId);
        const hadLocal = await FinDB.hasFamilyDb(currentId);
        await FinDB.openFamily(currentId, { name: fam ? fam.name : 'Família', role: fam ? fam.role : 'member' });
        try { await FinDB.seedGamificationIfEmpty(); } catch (e) { console.warn(e); }
        state.currentFamily = fam;

        if (hadLocal) {
            // ja tem dados neste aparelho: mostra e sincroniza em seguida
            await showHomeFromLocal();
            const applied = await pullAndSettle(currentId);
            if (applied) renderAll(); else renderDrawerFamily();
        } else {
            // primeiro acesso neste aparelho: pull antes de mostrar (evita flash de tela vazia)
            await pullAndSettle(currentId);
            await showHomeFromLocal();
        }

        // pull periodico em background
        startBackgroundSync();
    }

    let _wired = false;
    async function wireGlobalEventsOnce() {
        if (_wired) return;
        _wired = true;
        wireGlobalEvents();
        wireFamilyManageEvents();
    }

    async function reconcileFamiliesFromServer(serverFamilies) {
        // Cria registros locais para familias do servidor que nao existem aqui;
        // remove locais que sumiram do servidor.
        const localList = await FinDB.listFamilies();
        const serverIds = new Set(serverFamilies.map(f => f.id));
        for (const f of serverFamilies) {
            await FinDB.upsertFamily({ id: f.id, name: f.name, role: f.role, ownerId: f.owner_id, memberId: f.member_id || null });
        }
        for (const lf of localList) {
            if (!serverIds.has(lf.id)) {
                await FinDB.removeLocalFamily(lf.id);
            }
        }
    }

    let _bgSyncTimer = null;
    let _bgSyncVisibilityWired = false;
    // apos sincronizar, apura o orcamento pessoal (vira o mes => premio de moedas)
    const syncAndSettle = () => FinDB.sync.full()
        .then((r) => { if (r && r.pull && r.pull.ok) return runPersonalBudgetRewards(); })
        .catch(() => {});
    function startBackgroundSync() {
        if (_bgSyncTimer) clearInterval(_bgSyncTimer);
        _bgSyncTimer = setInterval(syncAndSettle, 30000);
        if (_bgSyncVisibilityWired) return;
        _bgSyncVisibilityWired = true;
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && _bgSyncTimer) {
                syncAndSettle();
            }
        });
    }

    function setupSyncDot() {
        const dot = $('#sync-dot');
        if (!dot) return;
        FinDB.sync.on((s) => {
            dot.hidden = false;
            dot.classList.remove('syncing', 'error');
            if (s.running) dot.classList.add('syncing');
            else if (s.error) dot.classList.add('error');
            else setTimeout(() => { dot.hidden = true; }, 800);
        });
    }

    // ============== AUTH SCREEN ==============
    function showAuthScreen() {
        showScreen('auth');
    }

    function wireAuthEvents() {
        $$('.auth-tab').forEach(b => b.addEventListener('click', () => {
            const t = b.dataset.authTab;
            $$('.auth-tab').forEach(x => x.classList.toggle('active', x === b));
            $$('.auth-pane').forEach(p => p.classList.toggle('active', p.dataset.authPane === t));
            $('#auth-magic-hint').hidden = true;
        }));

        const goMagic = () => {
            $$('.auth-tab').forEach(x => x.classList.toggle('active', x.dataset.authTab === 'magic'));
            $$('.auth-pane').forEach(p => p.classList.toggle('active', p.dataset.authPane === 'magic'));
            const v = $('#auth-login-email').value || '';
            if (v) $('#auth-magic-email').value = v;
        };
        $('#btn-auth-go-magic').addEventListener('click', goMagic);

        $('#btn-auth-login').addEventListener('click', async () => {
            const email = $('#auth-login-email').value.trim();
            const pwd = $('#auth-login-password').value;
            try {
                const r = await FinAuth.login(email, pwd);
                state.user = r.user;
                showLoadingOverlay('Carregando dados...');
                const me = await FinAuth.me();
                state.user = me.user;
                await onLoggedIn(me.families);
            } catch (e) { toast(e.message || 'Falha no login.'); }
        });

        $('#btn-auth-signup').addEventListener('click', async () => {
            const name = $('#auth-signup-name').value.trim();
            const email = $('#auth-signup-email').value.trim();
            const pwd = $('#auth-signup-password').value;
            try {
                await FinAuth.signup(email, pwd, name);
                showLoadingOverlay('Carregando dados...');
                const me = await FinAuth.me();
                state.user = me.user;
                await onLoggedIn(me.families);
            } catch (e) { toast(e.message || 'Falha no cadastro.'); }
        });

        $('#btn-auth-magic-send').addEventListener('click', async () => {
            const email = $('#auth-magic-email').value.trim();
            if (!email) { toast('Informe seu email.'); return; }
            try {
                await FinAuth.requestMagic(email);
                const hint = $('#auth-magic-hint');
                hint.hidden = false;
                hint.textContent = 'Pronto! Enviamos um link para ' + email + '. Abra seu email e clique para entrar. O link expira em 15 min.';
            } catch (e) { toast(e.message || 'Falha ao enviar link.'); }
        });
    }

    function showLoadingOverlay(text) {
        let o = $('#loading-overlay');
        if (!o) {
            o = document.createElement('div');
            o.id = 'loading-overlay';
            o.innerHTML = '<img id="loading-gif" class="loading-gif" alt="" width="180" height="180" /><div class="muted" id="loading-text">Carregando…</div>';
            document.body.appendChild(o);
        }
        setLoadingGif();
        o.classList.remove('hide');
        if (text) { const t = $('#loading-text'); if (t) t.textContent = text; }
    }

    // ============== INVITE ROUTE ==============
    async function handleInviteRoute(token) {
        showScreen('invite');
        const info = $('#invite-info');
        const errBox = $('#invite-error');
        const actions = $('#invite-actions');
        info.textContent = 'Carregando convite…';
        errBox.hidden = true;
        actions.hidden = true;

        let data;
        try { data = await FinAuth.previewInvite(token); }
        catch (e) {
            errBox.hidden = false; errBox.textContent = e.message || 'Convite inválido.';
            info.textContent = '';
            return;
        }
        if (data.status !== 'pendente') {
            errBox.hidden = false;
            errBox.textContent = 'Convite ' + data.status + '. Peça um novo para o administrador da família.';
            info.textContent = '';
            return;
        }
        info.innerHTML =
            `Você foi convidado por <b>${escapeHTML(data.invite.inviter_name || '')}</b> ` +
            `para entrar na família <b>${escapeHTML(data.invite.family_name)}</b>. ` +
            `<br><br>Email do convite: <b>${escapeHTML(data.invite.email)}</b>`;

        // descobre estado do usuario
        let me = null;
        try { me = await FinAuth.me(); } catch (e) { /* nao logado */ }

        actions.hidden = false;
        $$('#invite-actions > div').forEach(d => d.hidden = true);

        if (me && me.user && me.user.email && me.user.email.toLowerCase() === data.invite.email.toLowerCase()) {
            actions.querySelector('[data-invite-mode="logged"]').hidden = false;
            $('#btn-invite-accept').onclick = async () => {
                try {
                    await FinAuth.acceptInvite(token);
                    toast('Convite aceito.');
                    history.replaceState({}, '', '/');
                    showLoadingOverlay('Carregando dados...');
                    const me2 = await FinAuth.me();
                    state.user = me2.user;
                    await onLoggedIn(me2.families);
                } catch (e) { toast(e.message || e); }
            };
        } else if (me && me.user) {
            actions.querySelector('[data-invite-mode="wrong-account"]').hidden = false;
            $('#btn-invite-logout').onclick = async () => {
                try { await FinAuth.logout(); } catch {}
                await forgetCachedSession();
                location.reload();
            };
        } else {
            actions.querySelector('[data-invite-mode="signup"]').hidden = false;
            $('#btn-invite-signup').onclick = async () => {
                const name = $('#invite-name').value.trim();
                const pwd = $('#invite-password').value;
                if (!pwd || pwd.length < 6) { toast('Senha mínima 6 caracteres.'); return; }
                try {
                    await FinAuth.signupViaInvite(token, pwd, name);
                    history.replaceState({}, '', '/');
                    showLoadingOverlay('Carregando dados...');
                    const me2 = await FinAuth.me();
                    state.user = me2.user;
                    await onLoggedIn(me2.families);
                } catch (e) { toast(e.message || e); }
            };
            $('#btn-invite-magic').onclick = async () => {
                try {
                    await FinAuth.magicViaInvite(token);
                    info.innerHTML += '<br><br><b>Enviamos um link para seu email.</b>';
                    actions.hidden = true;
                } catch (e) { toast(e.message || e); }
            };
        }
    }

    // ============== MAGIC LINK ROUTE ==============
    async function handleMagicRoute(token) {
        $('#loading-text').textContent = 'Validando link...';
        try {
            const r = await FinAuth.verifyMagic(token);
            state.user = r.user;
            history.replaceState({}, '', '/');
            const me = await FinAuth.me();
            state.user = me.user;
            await onLoggedIn(me.families);
        } catch (e) {
            $('#loading-text').textContent = 'Link inválido ou expirado.';
            setTimeout(() => { history.replaceState({}, '', '/'); location.reload(); }, 2000);
        }
    }

    // ============== LOGOUT ==============
    async function logoutAndRestart() {
        try { await FinAuth.logout(); } catch {}
        // limpa contexto local; mantem dbs IndexedDB para offline futuro
        await forgetCachedSession();
        state.serverFamilies = [];
        state.currentFamily = null;
        if (_bgSyncTimer) clearInterval(_bgSyncTimer);
        location.href = '/';
    }

    // ============== FAMILY MANAGE (painel dentro de Famílias) ==============
    async function renderFamilyManageScreen(familyId) {
        const panel = $('#family-manage-panel');
        if (!familyId) {
            panel.hidden = true;
            return;
        }
        panel.hidden = false;
        $('#family-manage-title').textContent = 'Família atual';
        const inviteField = $('#invite-field');
        if (inviteField) inviteField.hidden = !canManage();

        const data = await FinAuth.familyMembers(familyId).catch(e => { toast(e.message || e); return null; });
        if (!data) {
            panel.hidden = true;
            return;
        }
        $('#family-manage-title').textContent = data.family.name || 'Família atual';

        const memList = $('#family-members-list');
        memList.innerHTML = '';
        const profiles = indexBy(FinDB.members.list(), 'id');
        for (const m of data.members) {
            const isMe = state.user && m.user_id === state.user.id;
            const row = document.createElement('div');
            row.className = 'family-row';
            row.innerHTML = `
                ${memberAvatarHTML(profiles[m.member_id] || null, 22)}
                <div class="family-row-info">
                    <div class="name">${escapeHTML(m.display_name || m.email)}${isMe ? '<span class="row-badge">Você</span>' : ''}<span class="row-badge ${m.role==='owner'?'':'warn'}">${m.role}</span></div>
                    <div class="row-meta">${escapeHTML(m.email)}</div>
                </div>
                <div class="row-actions"></div>`;
            const actions = row.querySelector('.row-actions');
            const myRole = currentRole();
            if (m.role !== 'owner' && (myRole === 'owner' || isMe)) {
                const btn = document.createElement('button');
                btn.textContent = isMe ? 'Sair' : 'Remover';
                btn.onclick = async () => {
                    const ok = await confirmAction(isMe ? 'Sair da família?' : 'Remover membro?', '');
                    if (!ok) return;
                    try {
                        if (isMe) {
                            await FinAuth.leaveFamily(familyId);
                            toast('Você saiu da família.');
                            const me = await FinAuth.me();
                            await onLoggedIn(me.families);
                        } else {
                            await FinAuth.removeMember(familyId, m.user_id);
                            toast('Removido.');
                            await renderFamiliesScreen();
                        }
                    } catch (e) { toast(e.message || e); }
                };
                actions.appendChild(btn);
            }
            memList.appendChild(row);
        }

        const invList = $('#family-invites-list');
        invList.innerHTML = '';
        if (!data.invites.length) {
            invList.innerHTML = '<div class="muted" style="padding:10px 16px">Nenhum convite pendente.</div>';
        }
        for (const inv of data.invites) {
            const row = document.createElement('div');
            row.className = 'family-row';
            row.innerHTML = `
                <div>
                    <div class="name">${escapeHTML(inv.email)}<span class="row-badge warn">${inv.role}</span></div>
                    <div class="row-meta">Expira ${new Date(inv.expires_at).toLocaleDateString('pt-BR')}</div>
                </div>
                <div class="row-actions"></div>`;
            const actions = row.querySelector('.row-actions');
            if (canManage()) {
                const btn = document.createElement('button');
                btn.textContent = 'Revogar';
                btn.onclick = async () => {
                    try {
                        await FinAuth.revokeInvite(familyId, inv.id);
                        toast('Convite revogado.');
                        await renderFamiliesScreen();
                    } catch (e) { toast(e.message || e); }
                };
                actions.appendChild(btn);
            }
            invList.appendChild(row);
        }
    }

    function currentRole() {
        const id = state.currentFamily && state.currentFamily.id;
        const f = state.serverFamilies.find(x => x.id === id);
        return f ? f.role : 'member';
    }
    function canManage() {
        const r = currentRole();
        return r === 'owner' || r === 'admin';
    }

    function wireFamilyManageEvents() {
        $('#btn-send-invite').addEventListener('click', async () => {
            const email = $('#invite-email-input').value.trim();
            if (!email) { toast('Informe um email.'); return; }
            const fid = await FinDB.getCurrentFamilyId();
            try {
                await FinAuth.invite(fid, email);
                toast('Convite enviado!');
                $('#invite-email-input').value = '';
                await renderFamiliesScreen();
            } catch (e) { toast(e.message || e); }
        });
        const saveSplitBtn = $('#btn-save-split-defaults');
        if (saveSplitBtn) saveSplitBtn.addEventListener('click', saveFamilySplitDefaults);
    }

    /** Percentual padrao do membro; se nao cadastrado, divide igual. */
    function memberDefaultSplitPercent(m, memberCount) {
        if (m && m.default_split_percent != null && m.default_split_percent !== '') {
            return Number(m.default_split_percent);
        }
        return round2(100 / Math.max(1, memberCount || 1));
    }

    function familySplitDefaultsSum() {
        const inputs = $$('#family-split-defaults-list input[data-member-id]');
        return inputs.reduce((s, inp) => s + (parseFloat(inp.value) || 0), 0);
    }

    function updateFamilySplitDefaultsTotal() {
        const tot = $('#family-split-defaults-total');
        if (!tot) return;
        const members = FinDB.members.list();
        if (members.length < 2) { tot.textContent = ''; return; }
        const sum = familySplitDefaultsSum();
        const ok = Math.abs(sum - 100) < 0.5;
        tot.innerHTML = `Soma: <strong style="color:${ok ? 'var(--primary-2)' : 'var(--warn)'}">${sum.toFixed(2)}%</strong> (precisa ser 100%)`;
    }

    function renderFamilySplitDefaults() {
        const panel = $('#family-split-defaults');
        const list = $('#family-split-defaults-list');
        if (!panel || !list) return;
        const members = FinDB.members.list();
        if (members.length < 2) {
            panel.hidden = true;
            list.innerHTML = '';
            return;
        }
        panel.hidden = false;
        const n = members.length;
        const anyConfigured = members.some(m => m.default_split_percent != null && m.default_split_percent !== '');
        list.innerHTML = '';
        for (const m of members) {
            const pct = anyConfigured
                ? (m.default_split_percent != null && m.default_split_percent !== '' ? Number(m.default_split_percent) : '')
                : memberDefaultSplitPercent(m, n);
            const row = document.createElement('div');
            row.className = 'family-split-row';
            row.innerHTML = `
                ${memberAvatarHTML(m, 18, { sm: true })}
                <div class="name">${escapeHTML(m.name)}</div>
                <div class="family-split-pct">
                    <input type="number" min="0" max="100" step="0.01" class="text-input flat"
                           data-member-id="${m.id}" inputmode="decimal"
                           aria-label="Percentual de ${escapeHTML(m.name)}"
                           value="${pct === '' ? '' : pct}" />
                    <span class="unit">%</span>
                </div>`;
            const inp = row.querySelector('input');
            inp.addEventListener('input', updateFamilySplitDefaultsTotal);
            list.appendChild(row);
        }
        updateFamilySplitDefaultsTotal();
    }

    async function saveFamilySplitDefaults() {
        const members = FinDB.members.list();
        if (members.length < 2) { toast('Cadastre pelo menos 2 membros.'); return; }
        const inputs = $$('#family-split-defaults-list input[data-member-id]');
        const items = [];
        for (const inp of inputs) {
            const raw = String(inp.value || '').trim();
            if (raw === '') { toast('Informe o percentual de cada membro.'); return; }
            const percent = Number(raw);
            if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
                toast('Percentuais devem ficar entre 0 e 100.');
                return;
            }
            items.push({ id: inp.dataset.memberId, percent });
        }
        const sum = items.reduce((s, x) => s + x.percent, 0);
        if (Math.abs(sum - 100) > 0.5) {
            toast('A soma dos percentuais deve ser 100%.');
            return;
        }
        try {
            await FinDB.members.updateDefaultSplits(items);
            toast('Divisão padrão salva.');
            renderFamilySplitDefaults();
            try { await FinDB.sync.push(); } catch (e) { console.warn(e); }
        } catch (e) { toast(e.message || e); }
    }

    function renderAll() {
        invalidateCosmetics();
        renderDrawerFamily();
        renderHome();
        renderTransactions();
        renderAccounts();
        renderCards();
        renderCategoriesScreen();
        renderTransfers();
        if (state.currentScreen === 'personal-budget') renderPersonalBudget();
    }

    /** Boot: so o que aparece na tela inicial; as outras telas renderizam logo depois, sem travar a abertura. */
    function renderBoot() {
        invalidateCosmetics();
        renderDrawerFamily();
        renderHome();
        const rest = () => {
            renderTransactions();
            renderAccounts();
            renderCards();
            renderCategoriesScreen();
            renderTransfers();
        };
        if (window.requestIdleCallback) requestIdleCallback(rest, { timeout: 1000 });
        else setTimeout(rest, 50);
    }

    // ---- Vinculo usuario <-> membro (perfil/avatar proprio) ----
    state.memberLinks = {}; // memberId -> userId (quem e dono de cada perfil)

    function getMyMember() {
        const mid = state.currentFamily && state.currentFamily.member_id;
        if (!mid) return null;
        return FinDB.members.list().find(m => m.id === mid) || null;
    }

    // Adolescentes e criancas so enxergam as proprias contas e lancamentos; adultos veem tudo da familia.
    function restrictedViewerId() {
        const me = getMyMember();
        return me && (me.kind === 'teen' || me.kind === 'child') ? me.id : null;
    }
    function applyViewerScope() {
        const id = restrictedViewerId();
        FinDB.setViewerScope(id);
        if (id) state.accountFilterId = id;
        return id;
    }

    function setMyMemberId(memberId) {
        const id = memberId || null;
        if (state.currentFamily) state.currentFamily.member_id = id;
        const f = state.serverFamilies.find(x => state.currentFamily && x.id === state.currentFamily.id);
        if (f) f.member_id = id;
        if (state.currentFamily) FinDB.upsertFamily({ id: state.currentFamily.id, memberId: id }).catch(() => {});
        if (state.user) {
            for (const k of Object.keys(state.memberLinks)) {
                if (state.memberLinks[k] === state.user.id) delete state.memberLinks[k];
            }
            if (id) state.memberLinks[id] = state.user.id;
            FinDB.game.setMemberLinks({ [id || '']: state.user.id }, { merge: true }).catch(() => {});
        }
    }

    async function refreshMemberLinks() {
        const fid = state.currentFamily && state.currentFamily.id;
        if (!fid || !state.user) return false;
        try {
            const r = await FinAuth.familyMembers(fid);
            state.memberLinks = {};
            for (const m of (r.members || [])) {
                if (m.member_id) state.memberLinks[m.member_id] = m.user_id;
                if (m.user_id === state.user.id) {
                    if (state.currentFamily) state.currentFamily.member_id = m.member_id || null;
                }
            }
            return await FinDB.game.setMemberLinks(state.memberLinks);
        } catch (e) { console.warn('refreshMemberLinks', e); }
        return false;
    }

    function normName(s) {
        return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    }

    // Vincula o usuario logado a um perfil proprio quando nao ha ambiguidade:
    //  1) perfil livre com o mesmo nome do usuario; 2) dono da familia -> perfil livre mais antigo.
    // Retorna o membro vinculado ou null.
    async function autoLinkMyMember() {
        if (!state.user || !state.currentFamily) return getMyMember();
        // o /me ja traz o member_id do usuario; so consulta os vinculos se ainda nao tiver perfil
        if (getMyMember()) return getMyMember();
        await refreshMemberLinks();
        const mine = getMyMember();
        if (mine) return mine;
        const fid = state.currentFamily.id;
        const free = FinDB.members.list().filter(m => !state.memberLinks[m.id]);
        if (!free.length) return null;
        const names = [state.user.displayName, (state.user.email || '').split('@')[0]]
            .map(normName).filter(Boolean);
        let pick = free.find(m => names.includes(normName(m.name)));
        if (!pick && state.currentFamily.role === 'owner') pick = free[0];
        if (!pick) return null;
        try {
            await FinAuth.linkMember(fid, pick.id);
            setMyMemberId(pick.id);
            return pick;
        } catch (e) { console.warn('autoLinkMyMember', e); return null; }
    }

    async function claimMember(memberId) {
        const fid = state.currentFamily && state.currentFamily.id;
        if (!fid) return;
        try {
            await FinAuth.linkMember(fid, memberId);
            setMyMemberId(memberId);
            toast('Perfil vinculado a você.');
            renderAll();
        } catch (e) { toast(e.message || e); }
    }

    /** Itens com data-kinds so aparecem para esses perfis; com data-hide-kinds somem para eles. */
    function applyDrawerForKind(kind) {
        const k = kind || 'adult';
        $$('#drawer .drawer-nav button').forEach(b => {
            const only = b.dataset.kinds ? b.dataset.kinds.split(',') : null;
            const hide = b.dataset.hideKinds ? b.dataset.hideKinds.split(',') : [];
            b.hidden = (only && !only.includes(k)) || hide.includes(k);
        });
    }

    async function renderDrawerFamily() {
        const id = await FinDB.getCurrentFamilyId();
        const list = await FinDB.listFamilies();
        const cur = list.find(f => f.id === id);
        $('#drawer-family-name').textContent = cur ? cur.name : 'FIN';

        // O avatar do drawer e SEMPRE o do membro vinculado ao usuario logado.
        // Sem fallback para o "primeiro membro" (que e o do criador da familia).
        const me = getMyMember();
        applyDrawerForKind(me && me.kind);
        const av = $('#drawer-avatar');
        const sub = $('#drawer-user-label');
        if (av) {
            if (me) {
                av.innerHTML = memberAvatarHTML(me, 28);
                av.dataset.memberId = me.id;
            } else {
                av.innerHTML = `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>`;
                delete av.dataset.memberId;
            }
        }
        if (sub) {
            const label = (state.user && (state.user.displayName || state.user.email)) || 'Gestão financeira familiar';
            if (!me) {
                sub.textContent = label;
            } else {
                // Evita "Killian · Killian Grando" quando membro e conta são o mesmo nome
                const a = normName(me.name);
                const b = normName(label);
                const overlap = a === b || b.startsWith(a + ' ') || a.startsWith(b + ' ');
                sub.textContent = overlap
                    ? (me.name.length >= String(label).length ? me.name : label)
                    : `${me.name} · ${label}`;
            }
        }
    }

    // ============== Navegação entre screens ==============
    function showScreen(name) {
        $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
        state.currentScreen = name;
        window.scrollTo(0, 0);
        if (name === 'reports') {
            loadReports()
                .then(() => { if (state.currentScreen === 'reports') window.FinReports.onShow(); })
                .catch((e) => { console.warn('FinReports.onShow', e); toast('Não foi possível abrir os relatórios.'); });
        }
    }

    // reports.js so e baixado quando a tela de relatorios e aberta
    let _reportsPromise = null;
    function loadReports() {
        if (window.FinReports) return Promise.resolve();
        if (!_reportsPromise) {
            _reportsPromise = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = '/reports.js';
                s.onload = resolve;
                s.onerror = () => { _reportsPromise = null; reject(new Error('Falha ao carregar reports.js')); };
                document.head.appendChild(s);
            });
        }
        return _reportsPromise;
    }

    // ============== Drawer / sheets ==============
    function openDrawer() {
        $('#drawer').classList.add('open');
        $('#drawer-backdrop').classList.add('show');
    }
    function closeDrawer() {
        $('#drawer').classList.remove('open');
        $('#drawer-backdrop').classList.remove('show');
    }
    function openSheet(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('open');
        $('#sheet-backdrop').classList.add('show');
    }
    function closeSheet(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('open');
        if (!$$('.sheet.open').length) $('#sheet-backdrop').classList.remove('show');
        el.dispatchEvent(new CustomEvent('sheet-closed'));
    }
    function closeAllSheets() {
        $$('.sheet.open').forEach(el => closeSheet(el.id));
    }

    // ============== Período (dia/semana/mês/ano/personalizado) ==============
    function periodRange() {
        const a = state.periodAnchor;
        switch (state.period) {
            case 'day':    return { from: isoDate(startOfDay(a)),   to: isoDate(endOfDay(a)),   label: a.toLocaleDateString('pt-BR') };
            case 'week':   {
                const f = startOfWeek(a), t = endOfWeek(a);
                return { from: isoDate(f), to: isoDate(t), label: `${f.toLocaleDateString('pt-BR')} – ${t.toLocaleDateString('pt-BR')}` };
            }
            case 'month':  {
                const f = startOfMonth(a), t = endOfMonth(a);
                const m = a.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                return { from: isoDate(f), to: isoDate(t), label: m.charAt(0).toUpperCase() + m.slice(1) };
            }
            case 'year':   {
                const f = startOfYear(a), t = endOfYear(a);
                return { from: isoDate(f), to: isoDate(t), label: String(a.getFullYear()) };
            }
            case 'custom': {
                if (!state.periodCustom) return { from: '0000-01-01', to: '9999-12-31', label: 'Período' };
                const f = parseISO(state.periodCustom.from), t = parseISO(state.periodCustom.to);
                return { from: state.periodCustom.from, to: state.periodCustom.to, label: `${f.toLocaleDateString('pt-BR')} – ${t.toLocaleDateString('pt-BR')}` };
            }
        }
    }

    function shiftPeriod(delta) {
        const a = new Date(state.periodAnchor);
        switch (state.period) {
            case 'day':   a.setDate(a.getDate() + delta); break;
            case 'week':  a.setDate(a.getDate() + 7 * delta); break;
            case 'month': a.setMonth(a.getMonth() + delta); break;
            case 'year':  a.setFullYear(a.getFullYear() + delta); break;
        }
        state.periodAnchor = a;
        renderHome();
    }

    // ============== HOME ==============
    function renderHome() {
        applyViewerScope();
        $$('#screen-home .tab').forEach(b => b.classList.toggle('active', b.dataset.tab === state.homeTab));
        $$('#screen-home .period').forEach(b => b.classList.toggle('active', b.dataset.period === state.period));

        const range = periodRange();
        $('#period-label').textContent = range.label;

        const filters = {
            type: state.homeTab,
            from: range.from,
            to: range.to,
            memberId: state.accountFilterId !== 'total' ? state.accountFilterId : null
        };

        const cats = FinDB.tx.aggregateByCategory(filters);
        const total = cats.reduce((s, c) => s + (c.total || 0), 0);

        $('#chart-amount').textContent = state.hideBalance ? '••••' : fmtBRLshort(total);

        // Saldo no topo: saldo TOTAL (todo o histórico) — igual aos prints
        let homeBalance;
        if (state.accountFilterId === 'total') {
            homeBalance = FinDB.members.list().reduce((s, m) => s + FinDB.tx.balance(m.id, {}), 0);
        } else {
            homeBalance = FinDB.tx.balance(state.accountFilterId, {});
        }
        $('#home-balance').textContent = state.hideBalance ? '••••' : fmtBRLshort(homeBalance);

        const accId = state.accountFilterId;
        if (accId === 'total') {
            $('#account-pill-name').textContent = 'Total';
        } else {
            const m = FinDB.members.list().find(x => x.id === accId);
            $('#account-pill-name').textContent = m ? m.name : 'Total';
        }

        renderDonut(cats, total);
        renderCategoryListHome(cats, total);
        renderFamilyHud();
        renderSettlementsBanner('settlements-home', { showOk: false });
    }

    /**
     * Aviso de acerto: quem precisa transferir quanto para quem (splits − transferencias).
     * hostId: elemento container. opts.showOk = mostra "tudo acertado" quando vazio (tela transferencias).
     */
    function renderSettlementsBanner(hostId, opts) {
        const host = typeof hostId === 'string' ? $('#' + hostId) : hostId;
        if (!host) return;
        const showOk = !!(opts && opts.showOk);
        let items = [];
        try { items = FinDB.settlements.list(); } catch (e) { console.warn(e); items = []; }
        if (!items.length) {
            if (showOk && FinDB.members.list().length > 1) {
                host.hidden = false;
                host.className = 'settlements-empty-ok';
                host.innerHTML = 'Ninguém deve nada no momento. Splits e transferências entre membros estão quitados.';
            } else {
                host.hidden = true;
                host.className = 'settlements-banner';
                host.innerHTML = '';
            }
            return;
        }
        host.hidden = false;
        host.className = 'settlements-banner';
        const me = getMyMember();
        const rowsHtml = items.map((s, idx) => {
            const iOwe = me && s.fromMemberId === me.id;
            const theyOweMe = me && s.toMemberId === me.id;
            const title = iOwe
                ? `Você deve transferir para ${escapeHTML(s.toName)}`
                : theyOweMe
                    ? `${escapeHTML(s.fromName)} deve transferir para você`
                    : `${escapeHTML(s.fromName)} → ${escapeHTML(s.toName)}`;
            const hint = iOwe
                ? 'Toque para registrar a transferência'
                : theyOweMe
                    ? 'Aguardando acerto do split'
                    : 'Toque para registrar a transferência';
            const amt = state.hideBalance ? '••••' : fmtBRL(s.amount);
            return `<button type="button" class="settlements-row" data-settle-idx="${idx}">
                <div class="copy">
                    <div class="name">${title}</div>
                    <div class="hint">${hint}</div>
                </div>
                <div class="amt">${amt}</div>
            </button>`;
        }).join('');
        host.innerHTML = `<div class="settlements-banner-title">Acertos pendentes</div>${rowsHtml}`;
        host.querySelectorAll('[data-settle-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                const s = items[Number(btn.dataset.settleIdx)];
                if (!s) return;
                openSettlementTransfer(s);
            });
        });
    }

    function pickMemberSettleAccount(memberId) {
        const accs = FinDB.accounts.forMember(memberId) || [];
        return accs.find(a => !accountIsAsset(a)) || accs[0] || null;
    }

    /** Abre o sheet de transferencia ja preenchido para quitar um acerto. */
    function openSettlementTransfer(s) {
        if (!s) return;
        const fromAcc = pickMemberSettleAccount(s.fromMemberId);
        const toAcc = pickMemberSettleAccount(s.toMemberId);
        if (!fromAcc || !toAcc || fromAcc.id === toAcc.id) {
            toast('Cadastre contas dos dois membros para registrar o acerto.');
            openTransferSheet(null);
            return;
        }
        openTransferSheet(null, {
            fromAccountId: fromAcc.id,
            toAccountId: toAcc.id,
            amount: s.amount
        });
    }

    function mascotEmoji(stage) {
        return ['🥚', '🐣', '🦊', '🛡️'][Math.min(3, Number(stage) || 0)] || '🐣';
    }

    function kindLabel(kind) {
        if (kind === 'teen') return 'Adolescente';
        if (kind === 'child') return 'Criança';
        return 'Adulto';
    }

    function renderFamilyHud() {
        const el = $('#family-hud');
        if (!el || !FinDB.game) return;
        let hud;
        try { hud = FinDB.game.homeHud(); } catch (e) { console.warn(e); el.hidden = true; return; }
        el.hidden = false;
        $('#hud-streak').textContent = String(hud.familyStreak || 0);
        const top = hud.board && hud.board[0];
        const topName = top ? top.member.name : '—';
        $('#hud-sub').textContent = `Primeiro do ranking: ${topName}`;
        const famName = state.currentFamily && state.currentFamily.name;
        $('#hud-title').textContent = famName ? `${famName} hoje` : 'Família hoje';
    }

    function renderDonut(cats, total) {
        const segs = $('#donut-segments');
        segs.innerHTML = '';
        if (!cats.length || total <= 0) return;

        const r = 72;
        const C = 2 * Math.PI * r;
        let acc = 0;
        for (const c of cats) {
            const len = (c.total / total) * C;
            const off = -acc;
            const path = `<circle class="donut-segment" cx="100" cy="100" r="${r}"
                stroke="${c.color || '#78d68c'}"
                stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
                stroke-dashoffset="${off.toFixed(2)}" />`;
            segs.insertAdjacentHTML('beforeend', path);
            acc += len;
        }
    }

    function renderCategoryListHome(cats, total) {
        const list = $('#category-list');
        list.innerHTML = '';
        if (!cats.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:24px;">Sem ${state.homeTab === 'income' ? 'renda' : 'despesas'} no período.</div>`;
            return;
        }
        for (const c of cats) {
            const pct = total > 0 ? Math.round((c.total / total) * 100) : 0;
            const row = document.createElement('div');
            row.className = 'row-item';
            row.innerHTML = `
                ${catIconHTML(c)}
                <div class="name">${escapeHTML(c.name)}</div>
                <div class="pct">${pct}%</div>
                <div class="amt">${fmtBRL(c.total)}</div>`;
            row.addEventListener('click', () => {
                state.txFilter = {
                    type: state.homeTab,
                    memberId: state.accountFilterId !== 'total' ? state.accountFilterId : '',
                    from: periodRange().from,
                    to: periodRange().to,
                    categoryId: c.category_id,
                    categoryName: c.name
                };
                $('#tx-list-title').textContent = c.name;
                showScreen('transactions');
                renderTransactions();
            });
            list.appendChild(row);
        }
    }

    // ============== Lista de Transações ==============
    function renderTransactions() {
        const f = state.txFilter || {};
        const list = $('#transactions-list');
        list.innerHTML = '';

        const filters = {};
        if (f.type && f.type !== 'all') filters.type = f.type;
        if (f.memberId) filters.memberId = f.memberId;
        if (f.from) filters.from = f.from;
        if (f.to) filters.to = f.to;
        if (f.categoryId) filters.categoryId = f.categoryId;

        const summary = [];
        if (f.type && f.type !== 'all') summary.push(f.type === 'income' ? 'Renda' : 'Despesas');
        if (f.memberId) {
            const m = FinDB.members.list().find(x => x.id === f.memberId);
            if (m) summary.push('Membro: ' + m.name);
        }
        if (f.from || f.to) summary.push((f.from || '...') + ' a ' + (f.to || '...'));
        if (f.categoryName) summary.push('Cat.: ' + f.categoryName);
        $('#tx-filter-summary').textContent = summary.join('   ·   ');

        const txs = FinDB.tx.list(filters);
        if (!txs.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:24px;">Nenhuma transação encontrada.</div>`;
            return;
        }
        const cats = indexBy(FinDB.categories.list(), 'id');
        const members = indexBy(FinDB.members.list(), 'id');
        const cards = indexBy(FinDB.cards.list(), 'id');
        const accounts = indexBy(FinDB.accounts.list(), 'id');
        const transfersById = indexBy(FinDB.transfers.list(), 'id');
        for (const t of txs) {
            const isTransfer = !!t.transfer_id;
            const cat = cats[t.category_id];
            const member = members[t.payer_id];
            const card = t.credit_card_id ? cards[t.credit_card_id] : null;
            const acc = t.account_id ? accounts[t.account_id] : null;
            const tr = isTransfer ? (transfersById[t.transfer_id] || FinDB.transfers.get(t.transfer_id)) : null;
            let source = card ? card.name : (acc ? acc.name : null);
            if (isTransfer && tr) {
                const fromName = tr.from_name || (accounts[tr.from_account_id] && accounts[tr.from_account_id].name) || '?';
                const toName = tr.to_name || (accounts[tr.to_account_id] && accounts[tr.to_account_id].name) || '?';
                source = t.type === 'expense'
                    ? `${fromName} → ${toName}`
                    : `${toName} ← ${fromName}`;
            }
            const splits = isTransfer ? [] : FinDB.tx.get(t.id).splits;
            const instBadge = (t.installment_count && t.installment_count > 1)
                ? `<span class="split-badge">${t.installment_number}/${t.installment_count}</span>`
                : '';
            const splitBadge = splits.length ? '<span class="split-badge">dividida</span>' : '';
            const transferBadge = isTransfer ? '<span class="split-badge">transferência</span>' : '';
            const metaParts = [
                member ? member.name : null,
                source,
                parseISO(t.date).toLocaleDateString('pt-BR'),
                t.comment || null
            ].filter(Boolean);
            const title = isTransfer
                ? ((cat && cat.name) || 'Transferência')
                : ((cat && cat.name) || 'Sem categoria');
            const iconHtml = isTransfer && !cat
                ? `<span class="cat-icon" style="background:var(--muted-icon);color:var(--primary-2)">${iconHTML('transfer', 22)}</span>`
                : catIconHTML(cat || (isTransfer
                    ? { color: 'var(--muted-icon)', icon: 'transfer' }
                    : { color: 'var(--muted-icon)', icon: 'help' }));
            const row = document.createElement('div');
            row.className = 'row-item transaction-row';
            row.innerHTML = `
                ${iconHtml}
                <div>
                    <div class="name">${escapeHTML(title)}${transferBadge}${instBadge}${splitBadge}</div>
                    <div class="meta">${escapeHTML(metaParts.join(' · '))}</div>
                </div>
                <div class="amt ${t.type}">${t.type === 'income' ? '+' : '-'} ${fmtBRL(t.amount)}</div>`;
            row.addEventListener('click', () => {
                if (isTransfer) openTransferSheet(t.transfer_id);
                else openTxForm(t.id);
            });
            list.appendChild(row);
        }
    }

    function indexBy(arr, key) {
        const o = {};
        for (const x of arr) o[x[key]] = x;
        return o;
    }
    function escapeHTML(s) {
        return String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[m]);
    }

    // ============== Form de Transação ==============
    function openTxForm(id) {
        const f = state.txForm;
        if (id) {
            const tx = FinDB.tx.get(id);
            if (!tx) { toast('Transação não encontrada.'); return; }
            if (tx.transfer_id) {
                openTransferSheet(tx.transfer_id);
                return;
            }
            f.id = tx.id;
            f.type = tx.type;
            f.amount = Number(tx.amount);
            f.payerId = tx.payer_id;
            f.accountId = tx.account_id || null;
            f.categoryId = tx.category_id;
            f.date = tx.purchase_date || tx.date;
            f.comment = tx.comment || '';
            f.tags = tx.tags.map(t => t.name);
            f.creditCardId = tx.credit_card_id || null;
            f.installmentCount = tx.installment_count || 1;
            f.installmentGroupId = tx.installment_group_id || null;
            f.installmentNumber = tx.installment_number || null;
            f.purchaseDate = tx.purchase_date || null;
            if (tx.splits.length) {
                f.splitMode = tx.splits.every(s => s.percent != null) ? 'percent' : 'equal';
                f.splits = tx.splits.map(s => ({ memberId: s.member_id, share: s.share, percent: s.percent, checked: true }));
            } else {
                f.splitMode = 'none';
                f.splits = [];
            }
            $('#tx-form-title').textContent = 'Editar transação';
            $('#btn-tx-delete').hidden = false;
        } else {
            f.id = null;
            f.type = state.homeTab;
            f.amount = 0;
            f.payerId = null;
            f.accountId = null;
            f.categoryId = null;
            // Se o dashboard está no período "Dia", pré-seleciona aquele dia
            f.date = state.period === 'day'
                ? isoDate(state.periodAnchor)
                : isoDate(new Date());
            f.comment = '';
            f.tags = [];
            f.splitMode = 'none';
            f.splits = [];
            f.creditCardId = null;
            f.installmentCount = 1;
            f.installmentGroupId = null;
            f.installmentNumber = null;
            f.purchaseDate = null;
            const preferredMember = state.accountFilterId !== 'total' ? state.accountFilterId : null;
            const pool = preferredMember
                ? FinDB.accounts.forMember(preferredMember)
                : FinDB.accounts.list();
            if (pool.length === 1) {
                f.accountId = pool[0].id;
                f.payerId = pool[0].member_id;
            }
            $('#tx-form-title').textContent = 'Adicionar transações';
            $('#btn-tx-delete').hidden = true;
        }
        renderTxForm();
        showScreen('tx-form');
    }

    function renderTxForm() {
        const f = state.txForm;

        $$('#screen-tx-form .tab').forEach(b => b.classList.toggle('active', b.dataset.txTab === f.type));

        $('#tx-amount').value = f.amount ? String(Number(f.amount)).replace('.', ',') : '0';
        $('#tx-amount').classList.toggle('income', f.type === 'income');

        const sourceLabel = $('#tx-source-label');
        if (sourceLabel) {
            sourceLabel.innerHTML = f.type === 'income'
                ? 'Conta bancária <span class="req">*</span>'
                : 'Conta ou cartão <span class="req">*</span>';
        }
        const acc = f.accountId ? FinDB.accounts.get(f.accountId) : null;
        const card = f.creditCardId ? FinDB.cards.get(f.creditCardId) : null;
        if (card) {
            const members = FinDB.cards.members(card.id).map(m => m.name).join(', ');
            $('#tx-account-select').textContent = members ? `${card.name} · ${members}` : card.name;
            $('#tx-account-select').style.color = 'var(--primary-2)';
        } else if (acc) {
            const label = acc.member_name ? `${acc.name} · ${acc.member_name}` : acc.name;
            $('#tx-account-select').textContent = label;
            $('#tx-account-select').style.color = 'var(--primary-2)';
        } else {
            $('#tx-account-select').textContent = 'Não selecionado';
            $('#tx-account-select').style.color = 'var(--danger)';
        }

        // categorias por tipo
        const grid = $('#tx-cat-grid');
        grid.innerHTML = '';
        const cats = FinDB.categories.list(f.type);
        for (const c of cats) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'cat-tile' + (f.categoryId === c.id ? ' selected' : '');
            tile.innerHTML = `${catIconHTML(c)}<span>${escapeHTML(c.name)}</span>`;
            tile.addEventListener('click', () => {
                f.categoryId = c.id;
                renderTxForm();
            });
            grid.appendChild(tile);
        }
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'cat-tile';
        more.innerHTML = `<span class="cat-icon" style="background:var(--muted-icon)">${iconHTML('more')}</span><span>Mais</span>`;
        more.addEventListener('click', () => {
            state.catTab = f.type === 'income' ? 'income' : 'expense';
            showScreen('categories');
            renderCategoriesScreen();
        });
        grid.appendChild(more);

        // datas (hoje / ontem / anteontem / dia escolhido / calendar)
        const dr = $('#tx-date-row');
        dr.innerHTML = '';
        const today = startOfDay(new Date());
        const dates = [
            { d: new Date(today), labelTop: today.getDate() + '/' + (today.getMonth()+1), labelBottom: 'hoje' },
            { d: (() => { const x = new Date(today); x.setDate(x.getDate()-1); return x; })(), labelTop: '', labelBottom: 'ontem' },
            { d: (() => { const x = new Date(today); x.setDate(x.getDate()-2); return x; })(), labelTop: '', labelBottom: 'anteontem' }
        ];
        const presetIsos = new Set(dates.map(dt => isoDate(dt.d)));
        // Se a data do formulário não é um dos atalhos, mostra pill extra já ativo
        if (f.date && !presetIsos.has(f.date)) {
            const chosen = parseISO(f.date);
            dates.unshift({
                d: chosen,
                labelTop: chosen.getDate() + '/' + (chosen.getMonth()+1),
                labelBottom: 'escolhido'
            });
        }
        for (const dt of dates) {
            dt.labelTop = dt.labelTop || (dt.d.getDate() + '/' + (dt.d.getMonth()+1));
            const iso = isoDate(dt.d);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'date-pill' + (f.date === iso ? ' active' : '');
            btn.innerHTML = `${dt.labelTop}<span class="small">${dt.labelBottom}</span>`;
            btn.addEventListener('click', () => { f.date = iso; renderTxForm(); });
            dr.appendChild(btn);
        }
        const calBtn = document.createElement('button');
        calBtn.type = 'button';
        calBtn.className = 'date-pill calendar';
        calBtn.innerHTML = svg('M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM7 12h5v5H7v-5z', 22);
        calBtn.addEventListener('click', openTxDatePicker);
        dr.appendChild(calBtn);

        // parcelas — só despesa no cartão (nova)
        const showInst = f.type === 'expense' && !!f.creditCardId && !f.id;
        $('#tx-installments-field').hidden = !showInst;
        if (showInst) {
            $('#tx-installments').value = String(f.installmentCount || 1);
            updateInstallmentsPreview();
        } else {
            $('#tx-installments-preview').textContent = '';
        }

        // ao editar parcela / compra no cartão
        const dateHint = $('#tx-date-hint');
        if (f.id && f.creditCardId && f.installmentCount > 1) {
            dateHint.hidden = false;
            dateHint.textContent = `Parcela ${f.installmentNumber}/${f.installmentCount} · vencimento na fatura. A data acima é a da compra original.`;
        } else if (f.type === 'expense' && f.creditCardId) {
            dateHint.hidden = false;
            dateHint.textContent = 'Data da compra — as parcelas entram nas faturas conforme o fechamento do cartão.';
        } else {
            dateHint.hidden = true;
            dateHint.textContent = '';
        }

        // splits — só aparece quando há mais de 1 membro e for despesa
        const showSplit = f.type === 'expense' && FinDB.members.list().length > 1;
        $('#tx-split-field').hidden = !showSplit;
        if (showSplit) {
            if (f.splitMode === 'none') $('#tx-split-summary').textContent = 'Não dividir (paga 100%)';
            else if (f.splitMode === 'equal') {
                const n = f.splits.filter(s => s.checked).length;
                $('#tx-split-summary').textContent = `Igual entre ${n} membro(s)`;
            } else {
                $('#tx-split-summary').textContent = 'Percentual personalizado';
            }
        }

        // tags
        const tl = $('#tx-tag-list');
        tl.innerHTML = '';
        for (const name of f.tags) {
            const chip = document.createElement('span');
            chip.className = 'chip solid';
            chip.innerHTML = `${escapeHTML(name)} <span class="x">×</span>`;
            chip.querySelector('.x').addEventListener('click', (e) => {
                e.stopPropagation();
                f.tags = f.tags.filter(x => x !== name);
                renderTxForm();
            });
            tl.appendChild(chip);
        }

        $('#tx-comment').value = f.comment || '';
        $('#tx-comment-count').textContent = String((f.comment || '').length);
    }

    function updateInstallmentsPreview() {
        const f = state.txForm;
        const el = $('#tx-installments-preview');
        if (!f.creditCardId || f.id) { el.textContent = ''; return; }
        const amount = parseFloat(String($('#tx-amount').value || '0').replace(',', '.')) || f.amount || 0;
        const count = Math.max(1, Math.min(48, Math.floor(Number($('#tx-installments').value) || 1)));
        f.installmentCount = count;
        if (!amount) { el.textContent = ''; return; }
        const preview = FinDB.tx.previewInstallments(f.date, f.creditCardId, count, amount);
        if (!preview.length) { el.textContent = ''; return; }
        el.textContent = preview.map(p =>
            `${p.number}/${p.count}: ${fmtBRL(p.amount)} em ${parseISO(p.date).toLocaleDateString('pt-BR')}`
        ).join(' · ');
    }

    function openTxDatePicker() {
        const base = state.txForm.date ? parseISO(state.txForm.date) : new Date();
        state.calView = new Date(base.getFullYear(), base.getMonth(), 1);
        renderCalGrid();
        openSheet('sheet-tx-date');
    }

    function renderCalGrid() {
        const view = state.calView;
        const selected = state.txForm.date;
        const todayIso = isoDate(new Date());

        $('#cal-month-label').textContent = view.toLocaleDateString('pt-BR', {
            month: 'long', year: 'numeric'
        });

        const grid = $('#cal-grid');
        grid.innerHTML = '';

        // Segunda = 0 … Domingo = 6 (igual à grade Sem–Dom)
        const first = new Date(view.getFullYear(), view.getMonth(), 1);
        const startOffset = (first.getDay() + 6) % 7;
        const start = new Date(first);
        start.setDate(1 - startOffset);

        for (let i = 0; i < 42; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            const iso = isoDate(d);
            const outside = d.getMonth() !== view.getMonth();
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cal-day'
                + (outside ? ' outside' : '')
                + (iso === todayIso ? ' today' : '')
                + (iso === selected ? ' selected' : '');
            btn.textContent = String(d.getDate());
            btn.setAttribute('aria-label', d.toLocaleDateString('pt-BR'));
            btn.addEventListener('click', () => {
                state.txForm.date = iso;
                closeSheet('sheet-tx-date');
                renderTxForm();
            });
            grid.appendChild(btn);
        }
    }

    async function saveTxForm() {
        const f = state.txForm;
        const amount = parseFloat(String($('#tx-amount').value || '0').replace(',', '.')) || 0;
        if (!amount || amount <= 0) { toast('Informe um valor válido.'); return; }
        if (f.type === 'income') {
            if (!f.accountId) { toast('Selecione a conta bancária.'); return; }
            f.creditCardId = null;
        } else if (!f.accountId && !f.creditCardId) {
            toast('Selecione uma conta bancária ou um cartão.');
            return;
        }
        if (f.creditCardId) f.accountId = null;
        if (f.accountId) f.creditCardId = null;
        if (!f.categoryId) { toast('Selecione uma categoria.'); return; }

        f.amount = amount;
        f.comment = $('#tx-comment').value || '';

        // splits: derivar a lista final
        let finalSplits = [];
        if (f.type === 'expense' && f.splitMode !== 'none' && f.splits.length) {
            const checked = f.splits.filter(s => s.checked);
            if (checked.length) {
                if (f.splitMode === 'equal') {
                    const sh = round2(amount / checked.length);
                    finalSplits = checked.map(s => ({ memberId: s.memberId, share: sh, percent: round2(100 / checked.length) }));
                    // ajusta soma
                    const diff = round2(amount - finalSplits.reduce((s, x) => s + x.share, 0));
                    if (finalSplits.length) finalSplits[0].share = round2(finalSplits[0].share + diff);
                } else {
                    const totalPct = checked.reduce((s, x) => s + (Number(x.percent) || 0), 0);
                    if (Math.abs(totalPct - 100) > 0.5) { toast('A soma dos percentuais deve ser 100%.'); return; }
                    finalSplits = checked.map(s => ({ memberId: s.memberId, share: round2(amount * (Number(s.percent) || 0) / 100), percent: Number(s.percent) }));
                }
            }
        }

        try {
            if (f.id) {
                // edição: mantém a data de vencimento da parcela; se for cartão, date do form = compra
                const existing = FinDB.tx.get(f.id);
                const dueDate = existing && existing.credit_card_id ? existing.date : f.date;
                await FinDB.tx.update(f.id, {
                    type: f.type, amount, payerId: f.payerId,
                    accountId: f.creditCardId ? null : f.accountId,
                    categoryId: f.categoryId,
                    date: dueDate, comment: f.comment, splits: finalSplits, tags: f.tags,
                    creditCardId: f.creditCardId || null,
                    purchaseDate: f.creditCardId ? f.date : null
                });
                toast('Transação atualizada.');
            } else if (f.type === 'expense' && f.creditCardId) {
                const count = Math.max(1, Math.min(48, Math.floor(Number($('#tx-installments').value) || f.installmentCount || 1)));
                const result = await FinDB.tx.createInstallments({
                    amount, payerId: f.payerId, categoryId: f.categoryId,
                    purchaseDate: f.date, comment: f.comment, splits: finalSplits, tags: f.tags,
                    creditCardId: f.creditCardId, installmentCount: count,
                    createdByUserId: state.user && state.user.id
                });
                toast(gameToast(result && result._game) || (count > 1
                    ? `${count} parcelas criadas (${result.dates.map(d => parseISO(d).toLocaleDateString('pt-BR')).join(', ')}).`
                    : 'Despesa no cartão adicionada.'));
            } else {
                const created = await FinDB.tx.create({
                    type: f.type, amount, payerId: f.payerId, accountId: f.accountId, categoryId: f.categoryId,
                    date: f.date, comment: f.comment, splits: finalSplits, tags: f.tags,
                    createdByUserId: state.user && state.user.id
                });
                toast(gameToast(created && created._game) || 'Transação adicionada.');
            }
            showScreen('home');
            renderHome();
            renderTransactions();
            renderAccounts();
        } catch (e) {
            console.error(e);
            toast('Erro: ' + (e.message || e));
        }
    }
    function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

    function gameToast(game) {
        if (!game || !game.gained || !game.gained.length) {
            if (game && game.streak && game.streak.current) return `Salvo · streak ${game.streak.current}`;
            return null;
        }
        const me = getMyMember();
        const fx = me && memberCosmetics(me.id).fx;
        if (fx) playCelebration(fx);
        const pts = game.gained.reduce((s, g) => s + (g.points || 0), 0);
        const coins = game.gained.reduce((s, g) => s + (g.coinsGained || 0), 0);
        const parts = [`+${pts} XP`];
        if (coins) parts.push(`+${coins} coins`);
        if (game.streak && game.streak.current) parts.push(`streak ${game.streak.current}`);
        return parts.join(' · ');
    }

    function renderFamilyPlay() {
        invalidateCosmetics();
        $$('#play-tabs .play-tab').forEach(b => b.classList.toggle('active', b.dataset.playTab === state.playTab));
        $$('#screen-family-play .play-pane').forEach(p => p.classList.toggle('active', p.dataset.playPane === state.playTab));

        const hud = FinDB.game.homeHud();
        $('#play-family-streak').textContent = `${hud.familyStreak || 0} dia${hud.familyStreak > 1 ? 's' : ''}`;

        const boardList = $('#play-board-list');
        boardList.innerHTML = '';
        (hud.board || []).forEach((row, i) => {
            const cos = memberCosmetics(row.member.id);
            const sticker = STICKER_EMOJI[cos.sticker] ? ` <span class="member-sticker">${STICKER_EMOJI[cos.sticker]}</span>` : '';
            const el = document.createElement('div');
            el.className = 'row-item';
            el.innerHTML = `
                ${memberAvatarHTML(row.member, 22)}
                <div class="name">${i === 0 ? '🥇 ' : i === 1 ? '🥈 ' : i === 2 ? '🥉 ' : ''}<span${cos.accent ? ` style="color:${cos.accent};font-weight:700"` : ''}>${escapeHTML(row.member.name)}</span>${sticker}
                    <div class="sub">${escapeHTML(cos.title || row.title)} · Nv.${row.stats.level || 1} · streak ${row.stats.streak_current || 0}</div>
                </div>
                <div class="pct"></div>
                <div class="amt">${row.points} pts</div>`;
            boardList.appendChild(el);
        });
        if (!(hud.board || []).length) {
            boardList.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Adicione membros para ver o placar.</div>`;
        }

        renderMascotAccessory($('#play-mascot'), hud);
        renderChallengeBanner($('#play-challenge'), hud);

        renderPlayRewards();
        renderPlayMissions();
        renderPlayGoals();
    }

    function renderMascotAccessory(mascot, hud) {
        if (!mascot) return;
        const acc = (hud.board || []).map(r => memberCosmetics(r.member.id).mascot).find(a => MASCOT_ACC_EMOJI[a]);
        let accEl = mascot.querySelector('.mascot-acc');
        if (acc) {
            if (!accEl) {
                accEl = document.createElement('span');
                accEl.className = 'mascot-acc';
                mascot.appendChild(accEl);
            }
            accEl.textContent = MASCOT_ACC_EMOJI[acc];
        } else if (accEl) accEl.remove();
    }

    function renderChallengeBanner(chal, hud) {
        if (!chal) return;
        if (hud.challenge) {
            chal.hidden = false;
            chal.textContent = `${hud.challenge.status === 'completed' ? 'Concluído: ' : 'Desafio: '}${hud.challenge.title} (${hud.challenge.progress_value || 0}/${hud.challenge.target_value || 7})`;
        } else chal.hidden = true;
    }

    const MASCOT_STAGE_NAMES = ['Ovo', 'Filhote', 'Raposa', 'Guardião'];

    function renderMascot() {
        invalidateCosmetics();
        let hud;
        try { hud = FinDB.game.homeHud(); } catch (e) { console.warn(e); return; }
        const stage = Math.min(3, hud.mascotStage || 0);
        renderMascotAccessory($('#mascot-big'), hud);
        $('#mascot-stage-name').textContent = `${mascotEmoji(stage)} ${MASCOT_STAGE_NAMES[stage]}`;
        $('#mascot-stage-steps').innerHTML = [0, 1, 2, 3]
            .map(i => `<span class="${i <= stage ? 'done' : ''}">${mascotEmoji(i)}</span>`).join('');
        $('#mascot-stage-hint').textContent = stage >= 3
            ? 'O mascote chegou no último nível!'
            : 'Completem os desafios da família para o mascote evoluir.';
        $('#mascot-family-streak').textContent = `${hud.familyStreak || 0} dia${hud.familyStreak > 1 ? 's' : ''}`;
        renderChallengeBanner($('#mascot-challenge'), hud);
    }

    function rewardEffectLabel(kind) {
        return ({
            frame: 'Moldura do avatar',
            title: 'Título no placar',
            accent: 'Cor do nome no placar',
            goal_skin: 'Ícone das suas metas',
            celebration: 'Efeito ao ganhar XP',
            mascot_acc: 'Acessório do mascote',
            sticker: 'Figurinha no placar',
            avatar_acc: 'Óculos do bonequinho'
        })[kind] || kind || '';
    }
    function rewardPreviewHTML(r, member) {
        const p = parseRewardPayload(r.payload);
        if (r.kind === 'frame' && /^[\w-]+$/.test(p.css || '')) {
            const base = memberAvatarHTML(member ? { ...member, id: null } : null, 22);
            return base.replace('class="cat-icon', `class="cat-icon frame ${p.css}`);
        }
        if (r.kind === 'avatar_acc' && (p.area === 'face' || p.area === 'head')) {
            const cfg = (member && parseFunkoConfig(member.avatar)) || defaultFunkoConfig(member && member.color);
            cfg[p.area] = p.acc;
            return `<span class="cat-icon has-photo reward-avatar" style="background:var(--primary-soft)"><img src="${funkoToDataUrl(cfg)}" alt="" /></span>`;
        }
        if (r.kind === 'accent' && /^#[0-9a-f]{3,8}$/i.test(p.color || '')) {
            return `<span class="cat-icon" style="background:${p.color}">Aa</span>`;
        }
        const emoji = r.kind === 'title' ? '🏷️'
            : r.kind === 'goal_skin' ? GOAL_SKIN_EMOJI[p.skin]
            : r.kind === 'celebration' ? CELEBRATION_EMOJI[p.fx]
            : r.kind === 'mascot_acc' ? MASCOT_ACC_EMOJI[p.acc]
            : r.kind === 'sticker' ? STICKER_EMOJI[p.sticker]
            : null;
        return `<span class="cat-icon reward-emoji" style="background:var(--primary-soft)">${emoji || '🎁'}</span>`;
    }

    function renderPlayRewards() {
        const members = FinDB.members.list();
        const sel = $('#play-reward-member');
        if (!members.some(m => m.id === state.playRewardMemberId)) {
            const me = getMyMember();
            state.playRewardMemberId = me ? me.id : (members[0] ? members[0].id : null);
        }
        sel.innerHTML = members.map(m =>
            `<option value="${m.id}" ${m.id === state.playRewardMemberId ? 'selected' : ''}>${escapeHTML(m.name)}</option>`
        ).join('');
        const memberId = state.playRewardMemberId;
        const member = members.find(m => m.id === memberId) || null;
        const st = memberId ? FinDB.game.getStats(memberId) : null;
        $('#play-coins').textContent = `${st ? (st.coins || 0) : 0} FinCoins`;
        const inv = new Set((memberId ? FinDB.game.inventoryList(memberId) : []).map(i => i.reward_code));
        const loadout = new Set((memberId ? FinDB.game.loadoutList(memberId) : []).map(i => i.reward_code));
        const list = $('#play-rewards-list');
        list.innerHTML = '';
        const rewards = FinDB.game.rewardsList();
        if (!rewards.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Nenhum item na loja ainda.</div>`;
            return;
        }
        const memberFunko = member ? parseFunkoConfig(member.avatar) : null;
        for (const r of rewards) {
            const owned = inv.has(r.code);
            // Acessorios do bonequinho ficam no proprio avatar (um por area), nao no loadout.
            const avatarAcc = r.kind === 'avatar_acc' ? parseRewardPayload(r.payload) : null;
            const equipped = avatarAcc
                ? !!(memberFunko && memberFunko[avatarAcc.area] === avatarAcc.acc)
                : loadout.has(r.code);
            const doEquip = () => avatarAcc
                ? setMemberFunkoAccessory(member, avatarAcc.area, avatarAcc.acc)
                : FinDB.game.equipReward(memberId, r.code);
            const doUnequip = () => avatarAcc
                ? setMemberFunkoAccessory(member, avatarAcc.area, 'none')
                : FinDB.game.unequipReward(memberId, r.code);
            const row = document.createElement('div');
            row.className = 'row-item';
            row.innerHTML = `
                ${rewardPreviewHTML(r, member)}
                <div class="name">${escapeHTML(r.title)}
                    <div class="sub">${escapeHTML(rewardEffectLabel(r.kind))} · ${r.cost_coins || 0} coins · nv.${r.min_level || 1}${r.unlock_rule === 'challenge' ? ' · só desafio' : ''}</div>
                </div>
                <div class="reward-actions"></div>`;
            const actions = row.querySelector('.reward-actions');
            if (!owned && r.unlock_rule !== 'challenge') {
                const buy = document.createElement('button');
                buy.textContent = 'Comprar';
                buy.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    try {
                        await FinDB.game.buyReward(memberId, r.code);
                        toast('Item comprado!');
                        renderFamilyPlay();
                    } catch (e) { toast(e.message || e); }
                });
                actions.appendChild(buy);
            } else if (owned && !equipped) {
                const eq = document.createElement('button');
                eq.textContent = avatarAcc ? 'Usar' : 'Equipar';
                eq.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    try {
                        await doEquip();
                        toast(avatarAcc ? 'Óculos no avatar!' : 'Equipado!');
                        if (r.kind === 'celebration') playCelebration(parseRewardPayload(r.payload).fx);
                        renderAll();
                        renderFamilyPlay();
                    } catch (e) { toast(e.message || e); }
                });
                actions.appendChild(eq);
            } else if (equipped) {
                const un = document.createElement('button');
                un.textContent = avatarAcc ? 'Tirar' : 'Desequipar';
                un.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    try {
                        await doUnequip();
                        toast('Item removido.');
                        renderAll();
                        renderFamilyPlay();
                    } catch (e) { toast(e.message || e); }
                });
                actions.innerHTML = `<span class="muted small">${avatarAcc ? 'Usando' : 'Equipado'}</span>`;
                actions.appendChild(un);
            } else {
                actions.innerHTML = `<span class="muted small">Bloqueado</span>`;
            }
            list.appendChild(row);
        }
    }

    function renderPlayMissions() {
        const list = $('#play-missions-list');
        list.innerHTML = '';
        const missions = FinDB.game.missionsList();
        if (!missions.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Nenhuma missão ainda.</div>`;
            return;
        }
        const members = Object.fromEntries(FinDB.members.list().map(m => [m.id, m]));
        const canManage = state.currentFamily && (state.currentFamily.role === 'owner' || state.currentFamily.role === 'admin');
        for (const m of missions) {
            const mem = members[m.assigned_member_id];
            const row = document.createElement('div');
            row.className = 'row-item';
            row.innerHTML = `
                ${memberAvatarHTML(mem, 22)}
                <div class="name">${escapeHTML(m.title)}
                    <div class="sub">${escapeHTML((mem && mem.name) || '—')} · ${m.status} · +${m.xp_reward || 0} XP</div>
                </div>
                <div class="reward-actions"></div>`;
            const actions = row.querySelector('.reward-actions');
            if (m.status === 'open') {
                const done = document.createElement('button');
                done.textContent = 'Concluí';
                done.addEventListener('click', async () => {
                    try { await FinDB.game.missionMarkDone(m.id); toast('Aguardando aprovação'); renderFamilyPlay(); }
                    catch (e) { toast(e.message || e); }
                });
                actions.appendChild(done);
            } else if (m.status === 'done_pending' && canManage) {
                const ok = document.createElement('button');
                ok.textContent = 'Aprovar';
                ok.addEventListener('click', async () => {
                    try {
                        const adults = FinDB.members.list().filter(x => (x.kind || 'adult') === 'adult');
                        await FinDB.game.missionApprove(m.id, { fromMemberId: adults[0] && adults[0].id });
                        toast('Missão aprovada!');
                        renderFamilyPlay();
                        renderAccounts();
                    } catch (e) { toast(e.message || e); }
                });
                actions.appendChild(ok);
            }
            list.appendChild(row);
        }
    }

    function renderPlayGoals() {
        const list = $('#play-goals-list');
        list.innerHTML = '';
        const goals = FinDB.game.goalsList();
        if (!goals.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Nenhuma meta ainda.</div>`;
            return;
        }
        for (const g of goals) {
            const pct = g.target_amount > 0 ? Math.min(100, Math.round((g.current_amount / g.target_amount) * 100)) : 0;
            const row = document.createElement('div');
            row.className = 'row-item';
            row.style.flexWrap = 'wrap';
            const skin = GOAL_SKIN_EMOJI[memberCosmetics(g.member_id).goalSkin];
            row.innerHTML = `
                <span class="cat-icon" style="background:var(--success-soft)">${skin || '🎯'}</span>
                <div class="name" style="flex:1">${escapeHTML(g.title)}
                    <div class="sub">${fmtBRL(g.current_amount)} / ${fmtBRL(g.target_amount)} · ${g.status}</div>
                    <div class="goal-meter"><span style="width:${pct}%"></span></div>
                </div>
                <div class="reward-actions"></div>`;
            if (g.status === 'open') {
                const btn = document.createElement('button');
                btn.textContent = 'Aportar';
                btn.addEventListener('click', () => openGoalContribute(g.id));
                row.querySelector('.reward-actions').appendChild(btn);
            }
            list.appendChild(row);
        }
    }

    function openMissionCreate() {
        const sel = $('#mission-member');
        sel.innerHTML = FinDB.members.list().map(m =>
            `<option value="${m.id}">${escapeHTML(m.name)} (${kindLabel(m.kind || 'adult')})</option>`
        ).join('');
        $('#mission-title').value = '';
        $('#mission-desc').value = '';
        $('#mission-xp').value = '15';
        $('#mission-coins').value = '5';
        $('#mission-money').value = '';
        openSheet('sheet-mission-create');
    }

    async function saveMissionCreate() {
        const title = ($('#mission-title').value || '').trim();
        if (!title) { toast('Informe o título.'); return; }
        try {
            await FinDB.game.missionCreate({
                title,
                description: $('#mission-desc').value || '',
                assignedMemberId: $('#mission-member').value,
                xpReward: Number($('#mission-xp').value) || 15,
                coinsReward: Number($('#mission-coins').value) || 5,
                moneyReward: $('#mission-money').value === '' ? null : Number($('#mission-money').value),
                createdByUserId: state.user && state.user.id
            });
            closeSheet('sheet-mission-create');
            toast('Missão criada.');
            renderFamilyPlay();
        } catch (e) { toast(e.message || e); }
    }

    function openGoalCreate() {
        const sel = $('#goal-member');
        sel.innerHTML = `<option value="">Meta da casa</option>` + FinDB.members.list().map(m =>
            `<option value="${m.id}">${escapeHTML(m.name)}</option>`
        ).join('');
        $('#goal-title').value = '';
        $('#goal-target').value = '';
        openSheet('sheet-goal-create');
    }

    async function saveGoalCreate() {
        const title = ($('#goal-title').value || '').trim();
        const target = Number($('#goal-target').value);
        if (!title || !(target > 0)) { toast('Título e valor alvo são obrigatórios.'); return; }
        try {
            await FinDB.game.goalCreate({
                title,
                targetAmount: target,
                memberId: $('#goal-member').value || null
            });
            closeSheet('sheet-goal-create');
            toast('Meta criada.');
            renderFamilyPlay();
            renderHome();
        } catch (e) { toast(e.message || e); }
    }

    function openGoalContribute(goalId) {
        state.goalContributeId = goalId;
        const sel = $('#goal-contrib-member');
        sel.innerHTML = FinDB.members.list().map(m =>
            `<option value="${m.id}">${escapeHTML(m.name)}</option>`
        ).join('');
        $('#goal-contrib-amount').value = '';
        openSheet('sheet-goal-contribute');
    }

    async function saveGoalContribute() {
        const amount = Number($('#goal-contrib-amount').value);
        if (!(amount > 0)) { toast('Informe o valor.'); return; }
        try {
            await FinDB.game.goalContribute({
                goalId: state.goalContributeId,
                memberId: $('#goal-contrib-member').value,
                amount
            });
            closeSheet('sheet-goal-contribute');
            toast('Aporte registrado.');
            renderFamilyPlay();
            renderHome();
        } catch (e) { toast(e.message || e); }
    }

    // ============== ORÇAMENTO PESSOAL ==============
    // Cada membro define quanto ganha por mês e quanto (%) reserva para cada categoria.
    // "Particular" => so o usuario que criou ve (o servidor nem entrega aos outros).
    // "Familia"    => os demais membros veem, somente leitura.
    // Mes fechado com todas as categorias dentro do limite => +30 moedas no dia 1 do mes seguinte.

    function pbUserId() { return (state.user && state.user.id) || state.pbOfflineUserId || null; }

    function pbFmtPct(n) {
        const v = Math.round((Number(n) || 0) * 100) / 100;
        return String(v).replace('.', ',');
    }
    function pbMonthLabel(key) {
        const [y, m] = String(key).split('-').map(Number);
        const s = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        return s.charAt(0).toUpperCase() + s.slice(1);
    }
    function pbMonthName(key) {
        const [y, m] = String(key).split('-').map(Number);
        return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
    }

    /** Apura meses encerrados e paga o premio. Nunca lanca erro (roda em login/sync). */
    async function runPersonalBudgetRewards() {
        // Premio do top 1 do placar mensal (dia 1) tambem e apurado aqui.
        try {
            const top = await FinDB.game.processMonthlyTop();
            if (top.length) {
                const members = FinDB.members.list();
                const names = top.map(t => {
                    const m = members.find(x => x.id === t.memberId);
                    return `${m ? m.name : 'Membro'} (${pbMonthName(t.month)})`;
                }).join(', ');
                const coins = top.reduce((s, t) => s + t.coins, 0);
                toast(`🏆 Top 1 do mês: ${names} · +${coins} moedas`);
                if (state.currentScreen === 'family-play') renderFamilyPlay();
            }
        } catch (e) { console.warn('placar mensal: apuracao falhou', e); }
        try {
            const uid = pbUserId();
            if (!uid) return;
            const awards = await FinDB.personalBudget.processRewards(uid);
            if (!awards.length) return;
            const total = awards.reduce((s, a) => s + a.coins, 0);
            const months = awards.map(a => pbMonthName(a.month)).join(', ');
            toast(`🪙 Orçamento cumprido (${months}): +${total} moedas!`);
            if (state.currentScreen === 'family-play') renderFamilyPlay();
            if (state.currentScreen === 'personal-budget') renderPersonalBudget();
        } catch (e) { console.warn('orcamento pessoal: apuracao falhou', e); }
    }

    function pbLinesHTML(ev) {
        return ev.lines.map(l => {
            const over = l.status === 'over';
            const note = over
                ? `passou ${fmtBRL(-l.remaining)}`
                : `resta ${fmtBRL(l.remaining)}`;
            return `
                <div class="pb-line">
                    <div class="pb-line-top">
                        ${catIconHTML({ icon: l.icon, color: l.color }, { sm: true })}
                        <div class="name">${escapeHTML(l.name)}
                            <div class="sub">${pbFmtPct(l.percent)}% · limite ${fmtBRL(l.limit)}</div>
                        </div>
                        <div class="pb-line-amt ${over ? 'over' : ''}">${fmtBRL(l.spent)}
                            <div class="muted small">${note}</div>
                        </div>
                    </div>
                    <div class="hud-budget-bar ${l.status}"><span style="width:${Math.min(100, l.pct)}%"></span></div>
                </div>`;
        }).join('');
    }

    function renderPersonalBudget() {
        const mine = $('#pb-mine');
        const sharedEl = $('#pb-shared');
        const btn = $('#btn-pb-edit');
        if (!mine || !sharedEl || !btn) return;

        const API = FinDB.personalBudget;
        const uid = pbUserId();
        const me = getMyMember();
        const cur = API.monthKey();
        const budget = uid && me ? API.get(uid) : null;

        if (!uid || !me) {
            btn.textContent = 'Vincular meu perfil';
            btn.dataset.mode = 'link';
            mine.innerHTML = `<div class="pb-card"><div class="pb-empty">
                <strong>Vincule o seu perfil</strong><br>
                O orçamento pessoal fica ligado ao seu usuário e ao seu perfil de membro.
                Toque no botão abaixo para vincular.</div></div>`;
        } else if (!budget) {
            btn.textContent = 'Criar orçamento';
            btn.dataset.mode = 'edit';
            mine.innerHTML = `<div class="pb-card"><div class="pb-empty">
                <strong>Planeje quanto reservar de cada ganho</strong><br>
                Ex.: você ganha R$ 2.000 por mês → 50% casa, 30% alimentação, 10% diversão em família e 10% investimentos.<br><br>
                Mantendo as despesas do mês dentro de <strong>todas</strong> as categorias, você ganha
                <strong>${API.REWARD_COINS} moedas</strong> no dia 1º do mês seguinte.<br><br>
                Só você vê, a menos que escolha compartilhar com a família.</div></div>`;
        } else {
            btn.textContent = 'Editar orçamento';
            btn.dataset.mode = 'edit';
            const ev = API.evaluate(budget, cur);
            const outside = Math.max(0, Math.round((FinDB.tx.total({ type: 'expense', from: ev.from, to: ev.to, memberId: me.id }) - ev.spentTotal) * 100) / 100);
            const overLines = ev.lines.filter(l => l.status === 'over');
            const nextName = pbMonthName(API.shiftMonth(cur, 1));
            let banner;
            if (overLines.length) {
                banner = `<div class="pb-banner bad">Passou do limite em <strong>${overLines.map(l => escapeHTML(l.name)).join(', ')}</strong>.
                    O prêmio de ${escapeHTML(pbMonthName(cur))} não é mais possível — no próximo mês você tenta de novo.</div>`;
            } else if (!ev.hasSpending) {
                banner = `<div class="pb-banner warn">Registre suas despesas do mês e feche dentro dos limites para ganhar
                    <strong>${API.REWARD_COINS} moedas</strong> em 1º de ${escapeHTML(nextName)}.</div>`;
            } else {
                banner = `<div class="pb-banner">No caminho! Terminando o mês com todas as categorias dentro do limite, você ganha
                    <strong>+${API.REWARD_COINS} moedas</strong> em 1º de ${escapeHTML(nextName)}.</div>`;
            }
            const stats = FinDB.game.getStats(me.id);
            const hist = API.history(budget);
            const histHTML = hist.length ? `
                <div class="pb-section-title" style="margin-top:14px">Meses anteriores</div>
                <div class="pb-history">${hist.map(h => {
                    const name = escapeHTML(pbMonthName(h.month));
                    if (!h.settled) return `<span class="pb-hist-chip">${name} · apurando</span>`;
                    return h.rewarded
                        ? `<span class="pb-hist-chip won">✅ ${name} +${h.coins} 🪙</span>`
                        : `<span class="pb-hist-chip">${name} · sem prêmio</span>`;
                }).join('')}</div>` : '';
            mine.innerHTML = `
                <div class="pb-card">
                    <div class="pb-card-head">
                        ${memberAvatarHTML(me, 22)}
                        <div class="grow">
                            <div class="pb-month">${escapeHTML(pbMonthLabel(cur))}</div>
                            <div class="pb-income">${fmtBRL(ev.income)}<span class="muted small"> / mês</span></div>
                        </div>
                        <span class="pb-badge ${budget.visibility === 'family' ? 'family' : ''}">
                            ${budget.visibility === 'family' ? '👨‍👩‍👧 Família vê' : '🔒 Particular'}</span>
                    </div>
                    <div class="pb-summary">
                        <div class="pb-chip">Planejado<strong>${fmtBRL(ev.plannedTotal)}</strong></div>
                        <div class="pb-chip ${ev.spentTotal > ev.plannedTotal ? 'over' : ''}">Gasto<strong>${fmtBRL(ev.spentTotal)}</strong></div>
                        <div class="pb-chip">Livre<strong>${pbFmtPct(ev.freePercent)}%</strong></div>
                    </div>
                    ${banner}
                    <div class="coins-pill" style="margin:12px 0 0">${stats ? (stats.coins || 0) : 0} FinCoins</div>
                </div>
                <div class="pb-card">
                    ${pbLinesHTML(ev)}
                    ${outside > 0 ? `<div class="muted small" style="margin-top:10px">Despesas em categorias sem limite neste orçamento: ${fmtBRL(outside)}</div>` : ''}
                    ${histHTML}
                </div>`;
        }

        // orcamentos que OUTROS membros escolheram compartilhar (somente leitura)
        const shared = uid ? API.listShared(uid) : [];
        if (!shared.length) {
            sharedEl.innerHTML = '';
        } else {
            sharedEl.innerHTML = `<div class="pb-section-title">Compartilhados pela família</div>` + shared.map(b => {
                const ev = API.evaluate(b, cur);
                return `
                    <div class="pb-card">
                        <div class="pb-card-head">
                            ${memberAvatarHTML(b.member, 22)}
                            <div class="grow">
                                <div class="pb-month">${escapeHTML((b.member && b.member.name) || 'Membro')} · ${escapeHTML(pbMonthLabel(cur))}</div>
                                <div class="pb-income">${fmtBRL(ev.income)}<span class="muted small"> / mês</span></div>
                            </div>
                            <span class="pb-badge family">Somente leitura</span>
                        </div>
                        <div style="margin-top:8px">${pbLinesHTML(ev)}</div>
                    </div>`;
            }).join('');
        }
    }

    async function onPbEditClick() {
        let me = getMyMember();
        if (!me) me = await autoLinkMyMember();
        if (!me) {
            toast('Vincule seu perfil: toque no seu avatar no menu e use "Este sou eu".');
            return;
        }
        openPbForm();
    }

    function openPbForm() {
        const uid = pbUserId();
        const b = uid ? FinDB.personalBudget.get(uid) : null;
        state.pbForm = b
            ? {
                isEdit: true,
                income: b.monthly_income,
                visibility: b.visibility === 'family' ? 'family' : 'private',
                items: b.items.map(i => ({ categoryId: i.category_id, percent: i.percent }))
            }
            : { isEdit: false, income: '', visibility: 'private', items: [] };
        showScreen('pbudget-form');
        renderPbForm();
    }

    function renderPbForm() {
        const f = state.pbForm;
        $('#pb-form-title').textContent = f.isEdit ? 'Editar orçamento' : 'Novo orçamento';
        $('#btn-pb-delete').hidden = !f.isEdit;
        $('#pb-income').value = f.income === '' || f.income == null ? '' : f.income;
        $$('input[name="pb-vis"]').forEach(r => { r.checked = r.value === f.visibility; });
        $('#pb-new-cat').value = '';
        renderPbItems();
        updatePbTotals();
    }

    function renderPbItems() {
        const f = state.pbForm;
        const wrap = $('#pb-items');
        wrap.innerHTML = '';
        const cats = FinDB.categories.list('expense');
        f.items.forEach((it, idx) => {
            const used = new Set(f.items.filter((_, i) => i !== idx).map(x => x.categoryId));
            const opts = cats.filter(c => !used.has(c.id))
                .map(c => `<option value="${c.id}" ${c.id === it.categoryId ? 'selected' : ''}>${escapeHTML(c.name)}</option>`)
                .join('');
            const row = document.createElement('div');
            row.className = 'pb-item';
            row.innerHTML = `
                <select class="text-input pb-cat" aria-label="Categoria">
                    ${it.categoryId ? '' : '<option value="" selected disabled>Escolha a categoria</option>'}${opts}
                </select>
                <div class="pb-pct-wrap">
                    <input class="text-input pb-pct" type="number" inputmode="decimal" min="0" max="100" step="0.5"
                           placeholder="0" aria-label="Percentual" value="${it.percent === '' || it.percent == null ? '' : it.percent}" />
                    <span class="muted">%</span>
                </div>
                <button type="button" class="icon-btn pb-del" aria-label="Remover categoria">
                    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                </button>
                <div class="pb-amount"></div>`;
            row.querySelector('.pb-cat').addEventListener('change', (e) => {
                it.categoryId = e.target.value;
                renderPbItems();
                updatePbTotals();
            });
            row.querySelector('.pb-pct').addEventListener('input', (e) => {
                it.percent = e.target.value === '' ? '' : Number(e.target.value);
                updatePbTotals();
            });
            row.querySelector('.pb-del').addEventListener('click', () => {
                f.items.splice(idx, 1);
                renderPbItems();
                updatePbTotals();
            });
            wrap.appendChild(row);
        });
        if (!f.items.length) {
            wrap.innerHTML = `<div class="muted small" style="padding:4px 18px 8px">Nenhuma categoria ainda. Ex.: Casa 50%, Alimentação 30%, Diversão em família 10%, Investimentos 10%.</div>`;
        }
    }

    function pbFormSum() {
        return Math.round(state.pbForm.items.reduce((s, i) => s + (Number(i.percent) || 0), 0) * 100) / 100;
    }

    function updatePbTotals() {
        const f = state.pbForm;
        const income = Number($('#pb-income').value) || 0;
        f.income = $('#pb-income').value === '' ? '' : income;
        const sum = pbFormSum();
        const free = Math.round((100 - sum) * 100) / 100;
        const el = $('#pb-total');
        el.className = 'pb-total' + (sum > 100.001 ? ' over' : (Math.abs(free) < 0.001 ? ' full' : ''));
        el.innerHTML = `Distribuído: <strong>${pbFmtPct(sum)}%</strong> · ` +
            (free >= -0.001 ? `Livre: <strong>${pbFmtPct(Math.max(0, free))}%</strong>` : `Passou <strong>${pbFmtPct(-free)}%</strong> de 100%`);
        $$('#pb-items .pb-item').forEach((row, i) => {
            const it = f.items[i];
            const amt = row.querySelector('.pb-amount');
            const pct = Number(it && it.percent) || 0;
            amt.textContent = income > 0 && pct > 0 ? `= ${fmtBRL(income * pct / 100)} por mês` : '';
        });
    }

    function pbAddItem(categoryId) {
        const f = state.pbForm;
        const cats = FinDB.categories.list('expense');
        const used = new Set(f.items.map(i => i.categoryId));
        const cat = categoryId ? cats.find(c => c.id === categoryId) : cats.find(c => !used.has(c.id));
        if (!cat) {
            toast('Todas as categorias de despesa já estão no orçamento. Crie uma nova abaixo.');
            $('#pb-new-cat').focus();
            return;
        }
        const remaining = Math.max(0, Math.round((100 - pbFormSum()) * 100) / 100);
        f.items.push({ categoryId: cat.id, percent: remaining > 0 ? remaining : '' });
        renderPbItems();
        updatePbTotals();
    }

    async function pbQuickCreateCategory() {
        const input = $('#pb-new-cat');
        const name = (input.value || '').trim();
        if (!name) { toast('Digite o nome da categoria.'); return; }
        const norm = normName(name);
        const existing = FinDB.categories.list('expense').find(c => normName(c.name) === norm);
        if (existing) {
            if (state.pbForm.items.some(i => i.categoryId === existing.id)) { toast('Essa categoria já está no orçamento.'); return; }
            pbAddItem(existing.id);
            input.value = '';
            return;
        }
        try {
            const created = await FinDB.categories.create({
                name, type: 'expense',
                icon: FinDB.categories.suggestIcon(name) || 'tag',
                color: COLORS[Math.floor(Math.random() * COLORS.length)]
            });
            input.value = '';
            pbAddItem(created.id);
            renderCategoriesScreen();
            toast('Categoria criada.');
        } catch (e) { toast(e.message || e); }
    }

    async function savePbForm() {
        const uid = pbUserId();
        const me = getMyMember();
        if (!uid || !me) { toast('Vincule seu perfil de membro primeiro.'); return; }
        const f = state.pbForm;
        const visEl = document.querySelector('input[name="pb-vis"]:checked');
        f.visibility = visEl && visEl.value === 'family' ? 'family' : 'private';
        try {
            await FinDB.personalBudget.save({
                userId: uid,
                memberId: me.id,
                income: Number($('#pb-income').value),
                visibility: f.visibility,
                items: f.items.map(i => ({ categoryId: i.categoryId, percent: Number(i.percent) }))
            });
            toast(f.visibility === 'family' ? 'Orçamento salvo e compartilhado com a família.' : 'Orçamento salvo. Só você vê.');
            showScreen('personal-budget');
            renderPersonalBudget();
        } catch (e) { toast(e.message || e); }
    }

    async function deletePbForm() {
        const ok = await confirmAction('Apagar orçamento', 'Seu orçamento pessoal será apagado (inclusive para a família, se estiver compartilhado). As moedas já ganhas continuam suas.');
        if (!ok) return;
        try {
            await FinDB.personalBudget.remove(pbUserId());
            toast('Orçamento apagado.');
            showScreen('personal-budget');
            renderPersonalBudget();
        } catch (e) { toast(e.message || e); }
    }

    function wirePersonalBudgetEvents() {
        $('#btn-pb-edit').addEventListener('click', onPbEditClick);
        $('#btn-pb-save').addEventListener('click', savePbForm);
        $('#btn-pb-delete').addEventListener('click', deletePbForm);
        $('#btn-pb-add-item').addEventListener('click', () => pbAddItem());
        $('#btn-pb-new-cat').addEventListener('click', pbQuickCreateCategory);
        $('#pb-new-cat').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pbQuickCreateCategory(); } });
        $('#pb-income').addEventListener('input', updatePbTotals);
        $$('input[name="pb-vis"]').forEach(r => r.addEventListener('change', () => { state.pbForm.visibility = r.value; }));
    }

    // ============== Splits sheet ==============
    function openSplitSheet() {
        const f = state.txForm;
        const members = FinDB.members.list();
        if (!members.length) { toast('Cadastre membros antes.'); return; }

        // se vazio, popula com todos os membros (usa % padrao da familia quando existir)
        if (!f.splits.length || f.splits.length !== members.length) {
            const prev = indexBy(f.splits, 'memberId');
            f.splits = members.map(m => ({
                memberId: m.id,
                share: prev[m.id] ? prev[m.id].share : 0,
                percent: prev[m.id] && prev[m.id].percent != null
                    ? prev[m.id].percent
                    : memberDefaultSplitPercent(m, members.length),
                checked: prev[m.id] ? prev[m.id].checked : (f.splitMode !== 'none')
            }));
        }
        $$('#split-mode button').forEach(b => b.classList.toggle('active', b.dataset.mode === f.splitMode));
        renderSplitList();
        openSheet('sheet-split');
    }

    function renderSplitList() {
        const f = state.txForm;
        const list = $('#split-list');
        list.innerHTML = '';
        const members = FinDB.members.list();
        const amount = parseFloat(String($('#tx-amount').value || '0').replace(',', '.')) || 0;

        for (const m of members) {
            const s = f.splits.find(x => x.memberId === m.id) || { memberId: m.id, share: 0, percent: 0, checked: false };
            const row = document.createElement('div');
            row.className = 'split-row' + (s.checked ? ' checked' : '');
            const inputDisabled = f.splitMode !== 'percent' ? 'disabled' : '';
            row.innerHTML = `
                ${memberAvatarHTML(m, 18, { sm: true })}
                <div>
                    <div class="name">${escapeHTML(m.name)}</div>
                    <div class="muted" style="font-size:12px">
                        <span class="check">${s.checked ? '✓' : ''}</span>
                        ${f.splitMode === 'equal' && s.checked ? fmtBRL(amount / Math.max(1, f.splits.filter(x=>x.checked).length)) : ''}
                        ${f.splitMode === 'percent' && s.checked ? fmtBRL((Number(s.percent) || 0) * amount / 100) : ''}
                    </div>
                </div>
                <input type="number" min="0" max="100" step="0.01" placeholder="%" value="${s.percent || ''}" ${inputDisabled} />`;
            row.addEventListener('click', (ev) => {
                if (ev.target.tagName === 'INPUT') return;
                if (f.splitMode === 'none') return;
                s.checked = !s.checked;
                if (!f.splits.find(x => x.memberId === m.id)) f.splits.push(s);
                renderSplitList();
            });
            const inp = row.querySelector('input');
            inp.addEventListener('input', () => {
                s.percent = parseFloat(inp.value) || 0;
                if (!f.splits.find(x => x.memberId === m.id)) f.splits.push(s);
                updateSplitTotal();
            });
            list.appendChild(row);
        }
        updateSplitTotal();
    }

    function updateSplitTotal() {
        const f = state.txForm;
        const tot = $('#split-total');
        if (f.splitMode !== 'percent') { tot.textContent = ''; return; }
        const sum = f.splits.filter(s => s.checked).reduce((s, x) => s + (Number(x.percent) || 0), 0);
        tot.innerHTML = `Soma: <strong style="color:${Math.abs(sum-100)<0.5?'var(--primary-2)':'var(--warn)'}">${sum.toFixed(2)}%</strong> (precisa ser 100%)`;
    }

    // ============== Contas bancárias + ativos ==============
    function accountIsAsset(a) {
        return !!(a && (a.kind === 'asset' || FinDB.accounts.isAsset(a)));
    }
    function assetTypeLabel(type) {
        const t = FinDB.accounts.assetTypes[type];
        return (t && t.label) || 'Ativo';
    }
    function transferEndpointLabel(a) {
        if (!a) return '?';
        if (accountIsAsset(a)) {
            const parent = a.parent_name || (a.parent_account_id && (FinDB.accounts.get(a.parent_account_id) || {}).name);
            const base = parent ? `${a.name} · ${parent}` : a.name;
            return a.member_name ? `${base} (${a.member_name})` : base;
        }
        return a.member_name ? `${a.name} · ${a.member_name}` : a.name;
    }

    function renderAccounts() {
        const accounts = FinDB.accounts.list();
        const banks = accounts.filter(a => !accountIsAsset(a));
        const assetsByParent = {};
        for (const a of accounts) {
            if (!accountIsAsset(a) || !a.parent_account_id) continue;
            if (!assetsByParent[a.parent_account_id]) assetsByParent[a.parent_account_id] = [];
            assetsByParent[a.parent_account_id].push(a);
        }
        const total = accounts.reduce((s, a) => s + FinDB.accounts.balance(a.id, {}), 0);
        $('#accounts-total').textContent = fmtBRL(total);

        const list = $('#accounts-list');
        list.innerHTML = '';
        if (!FinDB.members.list().length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Cadastre um membro da família (owner/convite ou “Membros da família” em Famílias) antes de criar contas.</div>`;
            return;
        }
        if (!banks.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Nenhuma conta bancária. Use + para cadastrar.</div>`;
            return;
        }
        for (const a of banks) {
            const group = document.createElement('div');
            group.className = 'account-group';
            const balance = FinDB.accounts.balance(a.id, {});
            const children = assetsByParent[a.id] || [];
            const childrenTotal = children.reduce((s, x) => s + FinDB.accounts.balance(x.id, {}), 0);
            const row = document.createElement('div');
            row.className = 'row-item';
            row.innerHTML = `
                <span class="cat-icon" style="background:${a.color || '#78d68c'}">${iconHTML(a.icon || 'bank', 22)}</span>
                <div class="name">${escapeHTML(a.name)}
                    <div class="sub">${escapeHTML(a.member_name || 'Sem titular')}${children.length ? ` · ${children.length} ativo${children.length > 1 ? 's' : ''}` : ''}${childrenTotal ? ` · investidos ${fmtBRL(childrenTotal)}` : ''}</div>
                </div>
                <div class="pct"></div>
                <div class="amt">${fmtBRL(balance)}</div>`;
            row.addEventListener('click', () => openBankAccountForm(a.id));
            group.appendChild(row);

            for (const asset of children) {
                const assetRow = document.createElement('div');
                assetRow.className = 'row-item asset-row';
                const assetBal = FinDB.accounts.balance(asset.id, {});
                assetRow.innerHTML = `
                    <span class="cat-icon" style="background:${asset.color || '#78d68c'}">${iconHTML(asset.icon || 'piggy', 20)}</span>
                    <div class="name">${escapeHTML(asset.name)}
                        <div class="sub">${escapeHTML(assetTypeLabel(asset.asset_type))}</div>
                    </div>
                    <div class="pct"></div>
                    <div class="amt">${fmtBRL(assetBal)}</div>`;
                assetRow.addEventListener('click', () => openAssetForm(asset.id));
                group.appendChild(assetRow);
            }

            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'btn-add-asset';
            addBtn.textContent = '+ Ativo financeiro';
            addBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                openAssetForm(null, a.id);
            });
            group.appendChild(addBtn);
            list.appendChild(group);
        }
    }

    function syncAccountMemberSelect() {
        const bf = state.bankForm;
        const m = bf.memberId ? FinDB.members.list().find(x => x.id === bf.memberId) : null;
        const el = $('#account-member-select');
        if (!el) return;
        el.textContent = m ? m.name : 'Não selecionado';
        el.style.color = m ? 'var(--primary-2)' : 'var(--danger)';
    }

    function syncAccountParentSelect() {
        const bf = state.bankForm;
        const el = $('#account-parent-select');
        if (!el) return;
        const parent = bf.parentAccountId ? FinDB.accounts.get(bf.parentAccountId) : null;
        el.textContent = parent ? parent.name : 'Não selecionada';
        el.style.color = parent ? 'var(--primary-2)' : 'var(--danger)';
    }

    function renderAssetTypeChips() {
        const row = $('#account-asset-type-row');
        if (!row) return;
        const bf = state.bankForm;
        const types = FinDB.accounts.assetTypes || {};
        row.innerHTML = '';
        for (const [key, meta] of Object.entries(types)) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'asset-type-chip' + (bf.assetType === key ? ' active' : '');
            btn.innerHTML = `${iconHTML(meta.icon || 'piggy', 16)} <span>${escapeHTML(meta.label)}</span>`;
            btn.addEventListener('click', () => {
                bf.assetType = key;
                if (!bf.id) {
                    bf.icon = meta.icon || 'piggy';
                    bf.color = meta.color || '#78d68c';
                    const refresh = () => {
                        renderIconGrid('#account-icon-grid', bf.icon, (k) => { bf.icon = k; refresh(); }, bf.color);
                        renderColorRow('#account-color-row', bf.color, (c) => { bf.color = c; refresh(); });
                    };
                    refresh();
                }
                renderAssetTypeChips();
            });
            row.appendChild(btn);
        }
    }

    function syncAccountFormMode() {
        const bf = state.bankForm;
        const isAsset = bf.kind === 'asset';
        const typeField = $('#account-asset-type-field');
        const parentField = $('#account-parent-field');
        const memberField = $('#account-member-field');
        const nameLabel = $('#account-name-label');
        const nameInput = $('#account-name');
        const hint = $('#account-initial-hint');
        if (typeField) typeField.hidden = !isAsset;
        if (parentField) parentField.hidden = !isAsset;
        if (memberField) memberField.hidden = isAsset;
        if (nameLabel) nameLabel.textContent = isAsset ? 'Nome do ativo' : 'Nome da conta';
        if (nameInput) nameInput.placeholder = isAsset ? 'Ex.: Cofrinho viagem, PETR4' : 'Ex.: Nubank, Itaú, Carteira';
        if (hint) {
            hint.textContent = isAsset
                ? 'Saldo já aplicado no ativo. Deixe em branco se for começar do zero e transferir depois.'
                : 'A partir desta data, despesas saem e receitas entram nesta conta. Deixe em branco se não quiser saldo inicial.';
        }
        if (isAsset) renderAssetTypeChips();
        syncAccountParentSelect();
        syncAccountMemberSelect();
    }

    function openBankAccountForm(id) {
        const bf = state.bankForm;
        bf.kind = 'bank';
        bf.parentAccountId = null;
        bf.assetType = 'piggy';
        if (id) {
            const a = FinDB.accounts.get(id);
            if (!a) return;
            if (accountIsAsset(a)) { openAssetForm(id); return; }
            bf.id = a.id; bf.name = a.name; bf.memberId = a.member_id;
            bf.icon = a.icon || 'bank'; bf.color = a.color || '#78d68c';
            bf.initialBalance = a.initial_balance != null ? String(a.initial_balance) : '';
            bf.initialBalanceDate = a.initial_balance_date || '';
            $('#account-form-title').textContent = 'Editar conta bancária';
            $('#btn-account-delete').hidden = false;
        } else {
            const members = FinDB.members.list();
            if (!members.length) {
                toast('Cadastre um membro da família antes.');
                openMembersSheet();
                return;
            }
            bf.id = null; bf.name = ''; bf.memberId = members.length === 1 ? members[0].id : null;
            bf.icon = 'bank'; bf.color = '#78d68c';
            bf.initialBalance = '';
            bf.initialBalanceDate = '';
            $('#account-form-title').textContent = 'Nova conta bancária';
            $('#btn-account-delete').hidden = true;
        }
        $('#account-name').value = bf.name;
        $('#account-initial-balance').value = bf.initialBalance;
        $('#account-initial-date').value = bf.initialBalanceDate;
        syncAccountFormMode();
        const refresh = () => {
            renderIconGrid('#account-icon-grid', bf.icon, (k) => { bf.icon = k; refresh(); }, bf.color);
            renderColorRow('#account-color-row', bf.color, (c) => { bf.color = c; refresh(); });
        };
        refresh();
        showScreen('account-form');
    }

    function openAssetForm(id, parentAccountId) {
        const banks = FinDB.accounts.list().filter(a => !accountIsAsset(a));
        if (!banks.length) {
            toast('Cadastre uma conta bancária antes de criar ativos.');
            return;
        }
        const bf = state.bankForm;
        bf.kind = 'asset';
        if (id) {
            const a = FinDB.accounts.get(id);
            if (!a || !accountIsAsset(a)) return;
            bf.id = a.id; bf.name = a.name; bf.memberId = a.member_id;
            bf.parentAccountId = a.parent_account_id;
            bf.assetType = a.asset_type || 'other';
            bf.icon = a.icon || 'piggy'; bf.color = a.color || '#78d68c';
            bf.initialBalance = a.initial_balance != null ? String(a.initial_balance) : '';
            bf.initialBalanceDate = a.initial_balance_date || '';
            $('#account-form-title').textContent = 'Editar ativo';
            $('#btn-account-delete').hidden = false;
        } else {
            const types = FinDB.accounts.assetTypes || {};
            const defaultType = types.piggy ? 'piggy' : Object.keys(types)[0] || 'other';
            const meta = types[defaultType] || {};
            const parentId = parentAccountId || banks[0].id;
            const parent = FinDB.accounts.get(parentId) || banks[0];
            bf.id = null; bf.name = '';
            bf.parentAccountId = parent.id;
            bf.memberId = parent.member_id;
            bf.assetType = defaultType;
            bf.icon = meta.icon || 'piggy';
            bf.color = meta.color || '#78d68c';
            bf.initialBalance = '';
            bf.initialBalanceDate = '';
            $('#account-form-title').textContent = 'Novo ativo financeiro';
            $('#btn-account-delete').hidden = true;
        }
        $('#account-name').value = bf.name;
        $('#account-initial-balance').value = bf.initialBalance;
        $('#account-initial-date').value = bf.initialBalanceDate;
        syncAccountFormMode();
        const refresh = () => {
            renderIconGrid('#account-icon-grid', bf.icon, (k) => { bf.icon = k; refresh(); }, bf.color);
            renderColorRow('#account-color-row', bf.color, (c) => { bf.color = c; refresh(); });
        };
        refresh();
        showScreen('account-form');
    }

    function openAccountMemberPicker() {
        const list = $('#account-member-picker');
        list.innerHTML = '';
        const members = FinDB.members.list();
        if (!members.length) {
            list.innerHTML = `<div class="muted" style="padding:12px">Nenhum membro. Use “Novo membro”.</div>`;
        }
        for (const m of members) {
            const row = document.createElement('div');
            row.className = 'picker-row' + (state.bankForm.memberId === m.id ? ' selected' : '');
            row.innerHTML = `
                <span class="radio-dot"></span>
                ${memberAvatarHTML(m, 18, { sm: true })}
                <div><div class="name">${escapeHTML(m.name)}</div><div class="meta">${kindLabel(m.kind || 'adult')}</div></div>
                <div></div>`;
            row.addEventListener('click', () => {
                state.bankForm.memberId = m.id;
                syncAccountMemberSelect();
                closeSheet('sheet-account-member');
            });
            list.appendChild(row);
        }
        openSheet('sheet-account-member');
    }

    function openAccountParentPicker() {
        const list = $('#account-parent-picker');
        if (!list) return;
        list.innerHTML = '';
        const banks = FinDB.accounts.list().filter(a => !accountIsAsset(a));
        if (!banks.length) {
            list.innerHTML = `<div class="muted" style="padding:12px">Nenhuma conta bancária.</div>`;
        }
        for (const a of banks) {
            const row = document.createElement('div');
            row.className = 'picker-row' + (state.bankForm.parentAccountId === a.id ? ' selected' : '');
            row.innerHTML = `
                <span class="radio-dot"></span>
                <span class="cat-icon sm" style="background:${a.color || '#78d68c'}">${iconHTML(a.icon || 'bank', 18)}</span>
                <div>
                    <div class="name">${escapeHTML(a.name)}</div>
                    <div class="meta">${escapeHTML(a.member_name || '')}</div>
                </div>
                <div></div>`;
            row.addEventListener('click', () => {
                state.bankForm.parentAccountId = a.id;
                state.bankForm.memberId = a.member_id;
                syncAccountParentSelect();
                closeSheet('sheet-account-parent');
            });
            list.appendChild(row);
        }
        openSheet('sheet-account-parent');
    }

    async function saveBankAccountForm() {
        const bf = state.bankForm;
        bf.name = ($('#account-name').value || '').trim();
        const isAsset = bf.kind === 'asset';
        if (!bf.name) { toast(isAsset ? 'Informe o nome do ativo.' : 'Informe o nome da conta.'); return; }
        if (isAsset) {
            if (!bf.parentAccountId) { toast('Selecione a conta bancária do ativo.'); return; }
        } else if (!bf.memberId) {
            toast('Selecione o titular (membro da família).');
            return;
        }
        const balRaw = ($('#account-initial-balance').value || '').trim();
        const dateRaw = ($('#account-initial-date').value || '').trim();
        if ((balRaw && !dateRaw) || (!balRaw && dateRaw)) {
            toast('Informe valor e data do saldo inicial, ou deixe os dois em branco.');
            return;
        }
        const payload = {
            name: bf.name,
            memberId: bf.memberId,
            icon: bf.icon,
            color: bf.color,
            kind: bf.kind,
            parentAccountId: isAsset ? bf.parentAccountId : null,
            assetType: isAsset ? bf.assetType : null,
            initialBalance: balRaw === '' ? null : Number(String(balRaw).replace(',', '.')),
            initialBalanceDate: dateRaw || null
        };
        try {
            if (bf.id) await FinDB.accounts.update(bf.id, payload);
            else await FinDB.accounts.create(payload);
            toast(isAsset ? 'Ativo salvo.' : 'Conta salva.');
            showScreen('accounts');
            renderAll();
        } catch (e) { toast('Erro: ' + (e.message || e)); }
    }

    async function deleteBankAccount() {
        const bf = state.bankForm;
        if (!bf.id) return;
        const isAsset = bf.kind === 'asset';
        const ok = await confirmAction(
            isAsset ? 'Apagar ativo' : 'Apagar conta bancária',
            'Tem certeza? Esta ação não pode ser desfeita.'
        );
        if (!ok) return;
        try { await FinDB.accounts.remove(bf.id); toast('Apagado.'); showScreen('accounts'); renderAll(); }
        catch (e) { toast(e.message || e); }
    }

    function openMembersSheet() {
        const list = $('#members-manage-list');
        list.innerHTML = '';
        const members = FinDB.members.list();
        if (!members.length) {
            list.innerHTML = `<div class="muted" style="padding:12px">Nenhum membro ainda.</div>`;
        }
        const viewerId = restrictedViewerId();
        for (const m of members) {
            const row = document.createElement('div');
            row.className = 'picker-row';
            const showBalance = !viewerId || m.id === viewerId;
            row.innerHTML = `
                ${memberAvatarHTML(m, 18, { sm: true })}
                <div>
                    <div class="name">${escapeHTML(m.name)} <span class="kind-badge">${kindLabel(m.kind || 'adult')}</span></div>
                    ${showBalance ? `<div class="meta">${fmtBRL(FinDB.tx.balance(m.id, {}))}</div>` : ''}
                </div>
                <div></div>`;
            row.addEventListener('click', () => {
                closeSheet('sheet-members');
                openMemberForm(m.id, 'families');
            });
            list.appendChild(row);
        }
        openSheet('sheet-members');
    }

    function syncKindChips() {
        $$('#member-kind-row .kind-chip').forEach(b => {
            b.classList.toggle('active', b.dataset.kind === state.memForm.kind);
        });
        const showAllow = state.memForm.kind === 'child' || state.memForm.kind === 'teen';
        const allowEl = $('#member-allowance-fields');
        if (allowEl) allowEl.hidden = !showAllow;
    }

    function openMemberForm(id, returnTo, opts) {
        state.memberFormReturnTo = returnTo || 'families';
        const mem = state.memForm;
        if (id) {
            const m = FinDB.members.list().find(x => x.id === id);
            if (!m) return;
            mem.id = m.id; mem.name = m.name; mem.icon = 'user'; mem.color = m.color || '#78d68c';
            mem.avatar = isAvatarDataUrl(m.avatar) ? m.avatar : null;
            mem.kind = m.kind || 'adult';
            mem.allowanceAmount = m.allowance_amount;
            mem.allowanceDay = m.allowance_day;
            $('#member-form-title').textContent = 'Editar membro';
            $('#btn-member-delete').hidden = false;
        } else {
            mem.id = null; mem.name = ''; mem.icon = 'user'; mem.color = '#78d68c';
            mem.avatar = null;
            mem.kind = 'adult'; mem.allowanceAmount = null; mem.allowanceDay = null;
            $('#member-form-title').textContent = 'Novo membro';
            $('#btn-member-delete').hidden = true;
        }
        $('#member-name').value = mem.name;
        $('#member-allowance-amount').value = mem.allowanceAmount != null ? mem.allowanceAmount : '';
        $('#member-allowance-day').value = mem.allowanceDay != null ? mem.allowanceDay : '';
        syncKindChips();
        const refresh = () => {
            syncMemberAvatarPreview();
            renderColorRow('#member-color-row', mem.color, (c) => { mem.color = c; refresh(); });
        };
        refresh();
        state.memberFormClaim = !!(opts && opts.claim);
        applyMemberOwnership();
        showScreen('member-form');
        // atualiza vinculos em segundo plano (ex.: outro usuario acabou de vincular)
        if (id) refreshMemberLinks().then(() => {
            if (state.memForm.id === id && state.currentScreen === 'member-form') applyMemberOwnership();
        });
    }

    // Quem e o dono (usuario) do perfil que esta sendo editado?
    // Perfil de OUTRO usuario: avatar bloqueado (cada usuario edita so o proprio avatar).
    function memberFormOwnership() {
        const id = state.memForm.id;
        const ownerUserId = id ? (state.memberLinks[id] || null) : null;
        const mine = !!(ownerUserId && state.user && ownerUserId === state.user.id);
        return { ownerUserId, mine, locked: !!(ownerUserId && !mine) };
    }

    function applyMemberOwnership() {
        const { ownerUserId, mine, locked } = memberFormOwnership();
        const mem = state.memForm;
        ['#btn-member-avatar-funko', '#btn-member-avatar-upload'].forEach(sel => {
            const b = $(sel); if (b) b.hidden = locked;
        });
        const clearBtn = $('#btn-member-avatar-clear');
        if (clearBtn) clearBtn.hidden = locked || !isAvatarDataUrl(mem.avatar);
        const hint = $('#member-avatar-hint');
        if (hint) hint.hidden = locked;
        const note = $('#member-link-note');
        if (note) {
            note.hidden = !(locked || mine);
            note.textContent = locked
                ? 'Este perfil pertence a outro usuário. Só ele pode alterar o avatar.'
                : (mine ? 'Este é o seu perfil. Só você altera o seu avatar.' : '');
        }
        const linkBtn = $('#btn-member-link-me');
        if (linkBtn) linkBtn.hidden = !(mem.id && !ownerUserId && state.user);
    }

    async function saveMemberForm() {
        const mem = state.memForm;
        mem.name = ($('#member-name').value || '').trim();
        if (!mem.name) { toast('Informe o nome.'); return; }
        const allowAmt = $('#member-allowance-amount').value;
        const allowDay = $('#member-allowance-day').value;
        const payload = {
            name: mem.name, icon: 'user', color: mem.color,
            avatar: isAvatarDataUrl(mem.avatar) ? mem.avatar : null,
            kind: mem.kind,
            allowanceAmount: allowAmt === '' ? null : Number(allowAmt),
            allowanceDay: allowDay === '' ? null : Number(allowDay)
        };
        // perfil de outro usuario: nunca sobrescreve o avatar dele (undefined = mantem o atual)
        if (memberFormOwnership().locked) delete payload.avatar;
        try {
            let created = null;
            if (mem.id) await FinDB.members.update(mem.id, payload);
            else created = await FinDB.members.create(payload);
            if (created && created.id && state.memberFormClaim) {
                state.memberFormClaim = false;
                try {
                    // o servidor precisa conhecer o membro antes do vinculo
                    try { await FinDB.sync.push(); } catch (e) { console.warn(e); }
                    await FinAuth.linkMember(state.currentFamily.id, created.id);
                    setMyMemberId(created.id);
                } catch (e) { console.warn('vinculo do novo perfil falhou', e); }
            }
            toast('Membro salvo.');
            if (state.memberFormReturnTo === 'account-form') {
                if (created && created.id) state.bankForm.memberId = created.id;
                else if (mem.id) state.bankForm.memberId = mem.id;
                syncAccountMemberSelect();
                showScreen('account-form');
            } else {
                showScreen('families');
                renderAll();
                await renderFamiliesScreen();
            }
        } catch (e) { toast('Erro: ' + (e.message || e)); }
    }

    async function deleteMember() {
        const mem = state.memForm;
        if (!mem.id) return;
        const ok = await confirmAction('Apagar membro', 'Tem certeza? Contas bancárias deste membro precisam ser removidas antes.');
        if (!ok) return;
        try {
            await FinDB.members.remove(mem.id);
            toast('Apagado.');
            showScreen('families');
            renderAll();
            await renderFamiliesScreen();
        } catch (e) { toast(e.message || e); }
    }

    // ============== Cartões de crédito ==============
    function renderCards() {
        const list = $('#cards-list');
        if (!list) return;
        list.innerHTML = '';
        const cards = FinDB.cards.list();
        if (!cards.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Nenhum cartão. Use + para cadastrar.</div>`;
            return;
        }
        for (const c of cards) {
            const members = FinDB.cards.members(c.id);
            const membersLabel = members.length
                ? members.map(m => m.name).join(', ')
                : 'Sem membros vinculados';
            const row = document.createElement('div');
            row.className = 'row-item';
            row.innerHTML = `
                <span class="cat-icon" style="background:${c.color || '#3d5afe'}">${iconHTML(c.icon || 'card', 22)}</span>
                <div>
                    <div class="name">${escapeHTML(c.name)}</div>
                    <div class="meta">Fecha dia ${c.closing_day} · Vence dia ${c.due_day}</div>
                    <div class="meta">${escapeHTML(membersLabel)}</div>
                </div>
                <div class="pct"></div>
                <div class="amt"></div>`;
            row.addEventListener('click', () => openCardForm(c.id));
            list.appendChild(row);
        }
    }

    function renderCardMembersPicker() {
        const list = $('#card-members-list');
        if (!list) return;
        list.innerHTML = '';
        const members = FinDB.members.list();
        const cf = state.cardForm;
        if (!members.length) {
            list.innerHTML = `<div class="muted empty-hint">Cadastre membros em Famílias → Membros da família.</div>`;
            return;
        }
        for (const m of members) {
            const checked = cf.memberIds.includes(m.id);
            const row = document.createElement('div');
            row.className = 'card-member-row' + (checked ? ' checked' : '');
            row.innerHTML = `
                ${memberAvatarHTML(m, 18)}
                <div class="name">${escapeHTML(m.name)}</div>
                <span class="check">${checked ? '✓' : ''}</span>`;
            row.addEventListener('click', () => {
                if (cf.memberIds.includes(m.id)) {
                    cf.memberIds = cf.memberIds.filter(id => id !== m.id);
                } else {
                    cf.memberIds = [...cf.memberIds, m.id];
                }
                renderCardMembersPicker();
            });
            list.appendChild(row);
        }
    }

    function openCardForm(id) {
        const cf = state.cardForm;
        if (id) {
            const c = FinDB.cards.get(id);
            if (!c) return;
            cf.id = c.id; cf.name = c.name; cf.dueDay = c.due_day; cf.closingDay = c.closing_day; cf.color = c.color || '#3d5afe';
            cf.memberIds = FinDB.cards.memberIds(c.id);
            $('#card-form-title').textContent = 'Editar cartão';
            $('#btn-card-delete').hidden = false;
        } else {
            cf.id = null; cf.name = ''; cf.dueDay = 15; cf.closingDay = 11; cf.color = '#3d5afe';
            const members = FinDB.members.list();
            cf.memberIds = members.length === 1 ? [members[0].id] : [];
            $('#card-form-title').textContent = 'Novo cartão';
            $('#btn-card-delete').hidden = true;
        }
        $('#card-name').value = cf.name;
        $('#card-due-day').value = String(cf.dueDay);
        $('#card-closing-day').value = String(cf.closingDay);
        const refresh = () => renderColorRow('#card-color-row', cf.color, (c) => { cf.color = c; refresh(); });
        refresh();
        renderCardMembersPicker();
        showScreen('card-form');
    }

    async function saveCardForm() {
        const cf = state.cardForm;
        cf.name = ($('#card-name').value || '').trim();
        cf.dueDay = parseInt($('#card-due-day').value, 10);
        cf.closingDay = parseInt($('#card-closing-day').value, 10);
        if (!cf.name) { toast('Informe o nome do cartão.'); return; }
        if (!cf.dueDay || cf.dueDay < 1 || cf.dueDay > 31) { toast('Dia de vencimento inválido (1–31).'); return; }
        if (!cf.closingDay || cf.closingDay < 1 || cf.closingDay > 31) { toast('Dia de fechamento inválido (1–31).'); return; }
        if (!FinDB.members.list().length) { toast('Cadastre membros antes.'); return; }
        if (!cf.memberIds.length) { toast('Vincule pelo menos um membro ao cartão.'); return; }
        const payload = {
            name: cf.name, dueDay: cf.dueDay, closingDay: cf.closingDay,
            color: cf.color, icon: 'card', memberIds: cf.memberIds
        };
        try {
            if (cf.id) await FinDB.cards.update(cf.id, payload);
            else await FinDB.cards.create(payload);
            toast('Cartão salvo.');
            showScreen('cards');
            renderCards();
        } catch (e) { toast('Erro: ' + (e.message || e)); }
    }

    async function deleteCardForm() {
        const cf = state.cardForm;
        if (!cf.id) return;
        const ok = await confirmAction('Apagar cartão', 'Tem certeza? Compras vinculadas impedem a exclusão.');
        if (!ok) return;
        try {
            await FinDB.cards.remove(cf.id);
            toast('Cartão apagado.');
            showScreen('cards');
            renderCards();
        } catch (e) { toast(e.message || e); }
    }

    // ============== Categorias screen ==============
    function renderCategoriesScreen() {
        $$('#screen-categories .tab').forEach(b => b.classList.toggle('active', b.dataset.catTab === state.catTab));
        const list = $('#categories-list');
        list.innerHTML = '';
        const cats = FinDB.categories.list(state.catTab);
        const budgetMap = Object.fromEntries(
            (state.catTab === 'expense' && FinDB.game ? FinDB.game.budgetProgress() : [])
                .map(b => [b.category_id, b])
        );
        for (const c of cats) {
            const row = document.createElement('div');
            row.className = 'row-item';
            const bp = budgetMap[c.id];
            row.innerHTML = `
                ${catIconHTML(c)}
                <div class="name">${escapeHTML(c.name)}
                    ${bp ? `<div class="sub">${bp.pct}% do orçamento · ${fmtBRL(bp.spent)}</div>
                    <div class="hud-budget-bar ${bp.status}"><span style="width:${Math.min(100, bp.pct)}%"></span></div>` : ''}
                </div>
                <div class="pct">${c.budget ? 'Orç.' : ''}</div>
                <div class="amt">${c.budget ? fmtBRL(c.budget) : ''}</div>`;
            row.addEventListener('click', () => openCategoryForm(c.id));
            list.appendChild(row);
        }
        if (!cats.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Sem categorias. Use + para criar.</div>`;
        }
    }

    function openCategoryForm(id) {
        const cf = state.catForm;
        // Enquanto o usuário não escolher ícone manualmente, o nome define a sugestão
        let manualIcon = false;
        let lastAutoIcon = null;
        if (id) {
            const c = FinDB.categories.list().find(x => x.id === id);
            cf.id = c.id; cf.name = c.name; cf.type = c.type;
            cf.icon = c.icon || 'help'; cf.color = c.color || '#78d68c'; cf.budget = c.budget;
            $('#category-form-title').textContent = 'Editar categoria';
            $('#btn-category-delete').hidden = false;
        } else {
            cf.id = null;
            if (!cf.type) cf.type = 'expense';
            cf.name = ''; cf.icon = 'help'; cf.color = '#78d68c'; cf.budget = null;
            $('#category-form-title').textContent = 'Criar categoria';
            $('#btn-category-delete').hidden = true;
        }
        $('#category-name').value = cf.name;
        $$('input[name="cat-type"]').forEach(r => r.checked = r.value === cf.type);
        $('#cat-budget-label').textContent = cf.type === 'income' ? 'Renda planejada' : 'Despesa planejada';
        $('#category-budget').value = cf.budget != null ? cf.budget : '';

        const hint = $('#category-icon-hint');
        const updateHint = () => {
            if (!hint) return;
            if (manualIcon) {
                hint.textContent = 'Ícone escolhido manualmente.';
            } else if (lastAutoIcon && cf.icon === lastAutoIcon) {
                hint.textContent = 'Ícone sugerido pelo nome — toque em outro para trocar.';
            } else {
                hint.textContent = 'O ícone é sugerido pelo nome; você pode trocar.';
            }
        };

        const refreshCatPickers = (scrollToIcon) => {
            renderIconGrid('#category-icon-grid', cf.icon, (k) => {
                cf.icon = k;
                manualIcon = true;
                updateHint();
                refreshCatPickers(true);
            }, cf.color);
            renderColorRow('#category-color-row', cf.color, (c) => { cf.color = c; refreshCatPickers(); });
            if (scrollToIcon) {
                const sel = $('#category-icon-grid .cat-tile.selected');
                if (sel && typeof sel.scrollIntoView === 'function') {
                    sel.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }
            }
            updateHint();
        };

        const applyIconFromName = (scroll) => {
            if (manualIcon) return;
            const suggested = FinDB.categories.suggestIcon(cf.name);
            if (suggested) {
                if (suggested !== cf.icon) {
                    cf.icon = suggested;
                    lastAutoIcon = suggested;
                    refreshCatPickers(!!scroll);
                } else {
                    lastAutoIcon = suggested;
                    updateHint();
                }
            } else if (lastAutoIcon && cf.icon === lastAutoIcon) {
                cf.icon = 'help';
                lastAutoIcon = null;
                refreshCatPickers(false);
            } else {
                updateHint();
            }
        };

        const nameInput = $('#category-name');
        nameInput.oninput = () => {
            cf.name = nameInput.value || '';
            applyIconFromName(true);
        };
        // Ao abrir (criar ou editar), alinha sugestão ao nome atual
        applyIconFromName(false);
        refreshCatPickers(true);
        showScreen('category-form');
    }

    async function saveCategoryForm() {
        const cf = state.catForm;
        cf.name = ($('#category-name').value || '').trim();
        if (!cf.name) { toast('Informe o nome.'); return; }
        cf.type = $$('input[name="cat-type"]').find(r => r.checked).value;
        if (!cf.icon || cf.icon === 'help') {
            cf.icon = FinDB.categories.suggestIcon(cf.name) || 'tag';
        }
        const b = $('#category-budget').value;
        cf.budget = b === '' ? null : Number(b);
        try {
            if (cf.id) await FinDB.categories.update(cf.id, cf);
            else await FinDB.categories.create(cf);
            toast('Salvo.');
            showScreen('categories');
            renderAll();
        } catch (e) { toast('Erro: ' + (e.message || e)); }
    }

    async function deleteCategoryForm() {
        const cf = state.catForm;
        if (!cf.id) return;
        const ok = await confirmAction('Apagar categoria', 'As transações que usam esta categoria ficarão sem categoria.');
        if (!ok) return;
        try { await FinDB.categories.remove(cf.id); toast('Apagado.'); showScreen('categories'); renderAll(); }
        catch (e) { toast(e.message || e); }
    }

    // ============== Icon / Color pickers ==============
    function renderIconGrid(sel, current, onPick, color) {
        const root = $(sel);
        if (!root) return;
        root.innerHTML = '';
        for (const k of ALL_ICON_KEYS) {
            const selected = k === current;
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'cat-tile' + (selected ? ' selected' : '');
            tile.title = k;
            const bg = selected && color ? color : 'var(--overlay-2)';
            const fg = selected && color ? '#fff' : 'var(--text)';
            tile.innerHTML = `<span class="cat-icon" style="background:${bg};color:${fg}">${iconHTML(k, 22)}</span>`;
            tile.addEventListener('click', () => onPick(k));
            root.appendChild(tile);
        }
    }
    function renderColorRow(sel, current, onPick) {
        const root = $(sel);
        root.innerHTML = '';
        for (const c of COLORS) {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'color-dot' + (c === current ? ' selected' : '');
            dot.style.background = c;
            dot.addEventListener('click', () => onPick(c));
            root.appendChild(dot);
        }
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'color-dot';
        more.style.background = 'var(--muted-icon)';
        more.title = 'Mais cores';
        more.textContent = '+';
        more.addEventListener('click', () => {
            const inp = document.createElement('input');
            inp.type = 'color';
            inp.value = current || '#78d68c';
            inp.addEventListener('change', () => onPick(inp.value));
            inp.click();
        });
        root.appendChild(more);
    }

    // ============== Account picker (home + tx form) ==============
    let _pendingAccountId = null;
    function openHomeAccountPicker() {
        const list = $('#account-picker-list');
        list.innerHTML = '';
        const viewerId = applyViewerScope();
        _pendingAccountId = state.accountFilterId;
        const members = FinDB.members.list().filter(m => !viewerId || m.id === viewerId);

        if (!viewerId) {
            const totalAmount = members.reduce((s, m) => s + FinDB.tx.balance(m.id, {}), 0);
            const totalRow = document.createElement('div');
            totalRow.className = 'picker-row' + (_pendingAccountId === 'total' ? ' selected' : '');
            totalRow.dataset.pickId = 'total';
            totalRow.innerHTML = `
                <span class="radio-dot"></span>
                <span class="cat-icon sm" style="background:var(--muted-icon);color:#fff">${iconHTML('wallet', 18)}</span>
                <div><div class="name">Total</div></div>
                <div class="amount">${fmtBRL(totalAmount)}</div>`;
            list.appendChild(totalRow);
        }

        for (const m of members) {
            const row = document.createElement('div');
            const bal = FinDB.tx.balance(m.id, {});
            row.className = 'picker-row' + (_pendingAccountId === m.id ? ' selected' : '');
            row.dataset.pickId = m.id;
            row.innerHTML = `
                <span class="radio-dot"></span>
                ${memberAvatarHTML(m, 18, { sm: true })}
                <div><div class="name">${escapeHTML(m.name)}</div></div>
                <div class="amount">${fmtBRL(bal)}</div>`;
            list.appendChild(row);
        }

        list.onclick = (e) => {
            const row = e.target.closest('.picker-row');
            if (!row) return;
            $$('#account-picker-list .picker-row').forEach(r => r.classList.remove('selected'));
            row.classList.add('selected');
            _pendingAccountId = row.dataset.pickId;
        };

        openSheet('sheet-account');
    }
    function confirmHomeAccountPicker() {
        if (_pendingAccountId) state.accountFilterId = _pendingAccountId;
        closeSheet('sheet-account');
        renderHome();
    }

    function openTxAccountPicker() {
        const list = $('#tx-account-picker');
        list.innerHTML = '';
        const isExpense = state.txForm.type === 'expense';
        const title = $('#tx-source-sheet-title');
        if (title) title.textContent = isExpense ? 'Selecionar conta ou cartão' : 'Selecionar conta bancária';

        const preferredMember = state.accountFilterId !== 'total' ? state.accountFilterId : null;
        const accounts = preferredMember
            ? FinDB.accounts.forMember(preferredMember)
            : FinDB.accounts.list();

        const addSection = (label) => {
            const h = document.createElement('div');
            h.className = 'field-label section-title';
            h.style.padding = '8px 4px 4px';
            h.textContent = label;
            list.appendChild(h);
        };

        const banks = accounts.filter(a => !accountIsAsset(a));
        const assets = accounts.filter(a => accountIsAsset(a));
        const appendAccountRows = (items, emptyText) => {
            if (!items.length) {
                const empty = document.createElement('div');
                empty.className = 'muted';
                empty.style.padding = '8px 12px';
                empty.textContent = emptyText;
                list.appendChild(empty);
                return;
            }
            for (const a of items) {
                const row = document.createElement('div');
                const selected = state.txForm.accountId === a.id && !state.txForm.creditCardId;
                row.className = 'picker-row' + (selected ? ' selected' : '');
                const bal = FinDB.accounts.balance(a.id, {});
                const owner = a.member_name || (FinDB.members.list().find(m => m.id === a.member_id) || {}).name || '';
                const meta = accountIsAsset(a)
                    ? `${assetTypeLabel(a.asset_type)}${a.parent_name ? ' · ' + a.parent_name : ''}`
                    : owner;
                row.innerHTML = `
                    <span class="radio-dot"></span>
                    <span class="cat-icon sm" style="background:${a.color || '#78d68c'}">${iconHTML(a.icon || (accountIsAsset(a) ? 'piggy' : 'bank'), 18)}</span>
                    <div>
                        <div class="name">${escapeHTML(a.name)}</div>
                        <div class="meta">${escapeHTML(meta)}</div>
                    </div>
                    <div class="amount">${fmtBRL(bal)}</div>`;
                row.addEventListener('click', () => {
                    state.txForm.accountId = a.id;
                    state.txForm.payerId = a.member_id;
                    state.txForm.creditCardId = null;
                    state.txForm.installmentCount = 1;
                    closeSheet('sheet-tx-account');
                    renderTxForm();
                });
                list.appendChild(row);
            }
        };

        addSection('Contas bancárias');
        appendAccountRows(
            banks,
            preferredMember ? 'Nenhuma conta deste membro.' : 'Cadastre contas em Contas Bancárias.'
        );
        addSection('Ativos financeiros');
        appendAccountRows(assets, 'Nenhum ativo. Crie em Contas Bancárias → + Ativo.');

        if (isExpense) {
            addSection('Cartões de crédito');
            let cards = FinDB.cards.list();
            if (preferredMember) {
                cards = cards.filter(c => FinDB.cards.memberIds(c.id).includes(preferredMember));
            }
            if (!cards.length) {
                const empty = document.createElement('div');
                empty.className = 'muted';
                empty.style.padding = '8px 12px';
                empty.textContent = preferredMember
                    ? 'Nenhum cartão vinculado a este membro.'
                    : 'Cadastre cartões em Menu → Cartões de Crédito.';
                list.appendChild(empty);
            }
            for (const c of cards) {
                const row = document.createElement('div');
                const selected = state.txForm.creditCardId === c.id;
                row.className = 'picker-row' + (selected ? ' selected' : '');
                const members = FinDB.cards.members(c.id);
                const membersLabel = members.map(m => m.name).join(', ') || 'Sem titulares';
                row.innerHTML = `
                    <span class="radio-dot"></span>
                    <span class="cat-icon sm" style="background:${c.color || '#3d5afe'}">${iconHTML(c.icon || 'card', 18)}</span>
                    <div>
                        <div class="name">${escapeHTML(c.name)}</div>
                        <div class="meta">${escapeHTML(membersLabel)} · fecha ${c.closing_day} · vence ${c.due_day}</div>
                    </div>
                    <div></div>`;
                row.addEventListener('click', () => {
                    state.txForm.creditCardId = c.id;
                    state.txForm.accountId = null;
                    if (!state.txForm.installmentCount) state.txForm.installmentCount = 1;
                    const ids = FinDB.cards.memberIds(c.id);
                    if (preferredMember && ids.includes(preferredMember)) {
                        state.txForm.payerId = preferredMember;
                    } else if (ids.length) {
                        state.txForm.payerId = ids[0];
                    }
                    closeSheet('sheet-tx-account');
                    renderTxForm();
                });
                list.appendChild(row);
            }
        }

        openSheet('sheet-tx-account');
    }

    // ============== Transferências ==============
    function renderTransfers() {
        renderSettlementsBanner('settlements-transfers', { showOk: true });
        const list = $('#transfers-list');
        list.innerHTML = '';
        const trs = FinDB.transfers.list();
        if (!trs.length) {
            list.innerHTML = `<div class="muted" style="text-align:center;padding:18px">Sem transferências.</div>`;
            return;
        }
        for (const t of trs) {
            const row = document.createElement('div');
            row.className = 'row-item transaction-row';
            const fromAcc = t.from_account_id ? FinDB.accounts.get(t.from_account_id) : null;
            const toAcc = t.to_account_id ? FinDB.accounts.get(t.to_account_id) : null;
            const fromLabel = fromAcc
                ? transferEndpointLabel(fromAcc)
                : (t.from_member_name && t.from_name !== t.from_member_name
                    ? `${t.from_name} (${t.from_member_name})` : (t.from_name || '?'));
            const toLabel = toAcc
                ? transferEndpointLabel(toAcc)
                : (t.to_member_name && t.to_name !== t.to_member_name
                    ? `${t.to_name} (${t.to_member_name})` : (t.to_name || '?'));
            row.innerHTML = `
                <span class="cat-icon" style="background:var(--muted-icon);color:var(--primary-2)">${iconHTML('transfer', 20)}</span>
                <div>
                    <div class="name">${escapeHTML(fromLabel)} → ${escapeHTML(toLabel)}</div>
                    <div class="meta">${parseISO(t.date).toLocaleDateString('pt-BR')}${t.comment ? ' · ' + escapeHTML(t.comment) : ''}</div>
                </div>
                <div class="amt">${fmtBRL(t.amount)}</div>`;
            row.addEventListener('click', () => openTransferSheet(t.id));
            list.appendChild(row);
        }
    }

    function openTransferSheet(id, prefs) {
        const editId = (typeof id === 'string' && id) ? id : null;
        const p = prefs || {};
        let accounts = FinDB.accounts.list();
        // Em acerto, inclui contas dos dois lados mesmo se o viewer estiver restrito.
        const ensureAcc = (accId) => {
            if (!accId || accounts.some(a => a.id === accId)) return;
            const extra = FinDB.accounts.get(accId);
            if (extra) accounts = accounts.concat([extra]);
        };
        ensureAcc(p.fromAccountId);
        ensureAcc(p.toAccountId);
        if (accounts.length < 2) {
            toast('Cadastre pelo menos 2 contas ou ativos para transferir.');
            return;
        }
        const fromSel = $('#transfer-from');
        const toSel = $('#transfer-to');
        const banks = accounts.filter(a => !accountIsAsset(a));
        const assets = accounts.filter(a => accountIsAsset(a));
        const option = (a) => {
            const prefix = accountIsAsset(a) ? 'Ativo · ' : '';
            return `<option value="${a.id}">${escapeHTML(prefix + transferEndpointLabel(a))}</option>`;
        };
        let opts = '';
        if (banks.length) {
            opts += `<optgroup label="Contas bancárias">${banks.map(option).join('')}</optgroup>`;
        }
        if (assets.length) {
            opts += `<optgroup label="Ativos financeiros">${assets.map(option).join('')}</optgroup>`;
        }
        if (!opts) opts = accounts.map(option).join('');
        fromSel.innerHTML = opts;
        toSel.innerHTML = opts;

        const existing = editId ? FinDB.transfers.get(editId) : null;
        if (editId && !existing) { toast('Transferência não encontrada.'); return; }

        state.transferEditId = existing ? existing.id : null;
        if (existing) {
            fromSel.value = existing.from_account_id;
            toSel.value = existing.to_account_id;
            $('#transfer-amount').value = existing.amount != null ? String(existing.amount) : '';
            $('#transfer-date').value = existing.date || isoDate(new Date());
            $('#transfer-sheet-title').textContent = 'Editar transferência';
            $('#btn-transfer-save').textContent = 'SALVAR';
            $('#btn-transfer-delete').hidden = false;
        } else {
            if (p.fromAccountId && accounts.some(a => a.id === p.fromAccountId)) fromSel.value = p.fromAccountId;
            if (p.toAccountId && accounts.some(a => a.id === p.toAccountId)) toSel.value = p.toAccountId;
            else if (!p.toAccountId) {
                const defaultTo = assets[0] || accounts.find(a => a.id !== fromSel.value) || accounts[1];
                if (defaultTo) toSel.value = defaultTo.id;
            }
            $('#transfer-amount').value = p.amount != null ? String(p.amount) : '';
            $('#transfer-date').value = isoDate(new Date());
            $('#transfer-sheet-title').textContent = p.amount != null ? 'Acerto de divisão' : 'Nova transferência';
            $('#btn-transfer-save').textContent = 'TRANSFERIR';
            $('#btn-transfer-delete').hidden = true;
        }
        openSheet('sheet-transfer');
    }
    async function saveTransfer() {
        const from = $('#transfer-from').value;
        const to = $('#transfer-to').value;
        const amount = parseFloat($('#transfer-amount').value || '0');
        const date = ($('#transfer-date').value || '').trim();
        if (!from || !to || from === to) { toast('Selecione origem e destino distintos.'); return; }
        if (!amount || amount <= 0) { toast('Valor inválido.'); return; }
        if (!date) { toast('Informe a data de efetivação.'); return; }
        try {
            const payload = { fromAccountId: from, toAccountId: to, amount, date };
            if (state.transferEditId) {
                await FinDB.transfers.update(state.transferEditId, payload);
                toast('Transferência atualizada.');
            } else {
                await FinDB.transfers.create(payload);
                toast('Transferência criada.');
            }
            state.transferEditId = null;
            closeSheet('sheet-transfer');
            renderAccounts();
            renderTransfers();
            renderHome();
            renderTransactions();
        } catch (e) { toast(e.message || e); }
    }
    async function deleteTransfer() {
        if (!state.transferEditId) return;
        const ok = await confirmAction('Apagar transferência?', 'Esta ação não pode ser desfeita.');
        if (!ok) return;
        try {
            await FinDB.transfers.remove(state.transferEditId);
            state.transferEditId = null;
            closeSheet('sheet-transfer');
            toast('Transferência apagada.');
            renderAccounts();
            renderTransfers();
            renderHome();
            renderTransactions();
        } catch (e) { toast(e.message || e); }
    }

    // ============== Famílias (lista + gerenciar) ==============
    async function renderFamiliesScreen() {
        const list = $('#families-list');
        list.innerHTML = '';
        const fams = state.serverFamilies || [];
        const cur = await FinDB.getCurrentFamilyId();
        if (!fams.length) {
            list.innerHTML = '<div class="muted" style="text-align:center;padding:24px;">Nenhuma família. Crie a primeira no botão +.</div>';
            await renderFamilyManageScreen(null);
            renderFamilySplitDefaults();
            return;
        }
        for (const f of fams) {
            const row = document.createElement('div');
            row.className = 'family-row' + (f.id === cur ? ' is-current' : '');
            row.innerHTML = `
                <span class="icon-wrap">${iconHTML('home', 20)}</span>
                <div>
                    <div class="name">${escapeHTML(f.name)}${f.id === cur ? '<span class="pill">ATUAL</span>' : ''}<span class="row-badge ${f.role==='owner'?'':'warn'}">${f.role}</span></div>
                    <div class="meta">${escapeHTML(f.role)}</div>
                </div>
                <div class="family-row-actions"></div>`;
            const rowActions = row.querySelector('.family-row-actions');
            if (f.role === 'owner' || f.role === 'admin') {
                const editBtn = document.createElement('button');
                editBtn.className = 'menu-btn';
                editBtn.title = 'Editar nome';
                editBtn.setAttribute('aria-label', 'Editar nome da família');
                editBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
                editBtn.addEventListener('click', (ev) => { ev.stopPropagation(); openFamilyEditSheet(f); });
                rowActions.appendChild(editBtn);
            }
            if (f.role === 'owner') {
                const delBtn = document.createElement('button');
                delBtn.className = 'menu-btn danger';
                delBtn.title = 'Excluir família';
                delBtn.setAttribute('aria-label', 'Excluir família');
                delBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>';
                delBtn.addEventListener('click', (ev) => { ev.stopPropagation(); deleteFamily(f); });
                rowActions.appendChild(delBtn);
            }
            row.addEventListener('click', async () => {
                if (f.id === cur) return;
                await FinDB.openFamily(f.id, { name: f.name, role: f.role });
                state.currentFamily = f;
                try { await FinDB.sync.pull(f.id); } catch {}
                await FinDB.seedDefaultsIfEmpty();
                try { await autoLinkMyMember(); await refreshMemberLinks(); } catch (e) { console.warn(e); }
                await runPersonalBudgetRewards();
                renderAll();
                await renderFamiliesScreen();
                toast('Família selecionada: ' + f.name);
            });
            list.appendChild(row);
        }
        await renderFamilyManageScreen(cur);
        renderFamilySplitDefaults();
    }

    let _editingFamilyId = null;

    function openFamilyCreateSheet() {
        _editingFamilyId = null;
        $('#sheet-family-title').textContent = 'Nova família';
        $('#family-name-input').value = '';
        openSheet('sheet-family');
    }
    function openFamilyEditSheet(f) {
        _editingFamilyId = f.id;
        $('#sheet-family-title').textContent = 'Editar família';
        $('#family-name-input').value = f.name || '';
        openSheet('sheet-family');
    }
    async function renameFamily(familyId, name) {
        await FinAuth.renameFamily(familyId, name);
        const f = (state.serverFamilies || []).find(x => x.id === familyId);
        if (f) f.name = name;
        if (state.currentFamily && state.currentFamily.id === familyId) state.currentFamily.name = name;
        await FinDB.upsertFamily({ id: familyId, name });
        closeSheet('sheet-family');
        await renderDrawerFamily();
        await renderFamiliesScreen();
        toast('Nome atualizado.');
    }
    async function deleteFamily(f) {
        const ok = await confirmAction(
            'Excluir família?',
            `A família "${f.name}" será excluída. Só é possível se não houver despesas ou receitas vinculadas.`
        );
        if (!ok) return;
        try {
            const cur = await FinDB.getCurrentFamilyId();
            // garante que lancamentos locais ainda nao enviados sejam considerados pelo servidor
            if (f.id === cur) { try { await FinDB.sync.push(f.id); } catch {} }
            await FinAuth.deleteFamily(f.id);
            const me = await FinAuth.me();
            state.user = me.user;
            if (f.id === cur) {
                await onLoggedIn(me.families);
                if (me.families.length) {
                    showScreen('families');
                    await renderFamiliesScreen();
                }
            } else {
                await reconcileFamiliesFromServer(me.families);
                state.serverFamilies = me.families;
                await renderFamiliesScreen();
            }
            toast('Família excluída.');
        } catch (e) { toast(e.message || e); }
    }
    async function saveFamily() {
        const name = ($('#family-name-input').value || '').trim();
        if (!name) { toast('Informe o nome.'); return; }
        if (_editingFamilyId) {
            try { await renameFamily(_editingFamilyId, name); }
            catch (e) { toast(e.message || e); }
            return;
        }
        try {
            const r = await FinAuth.createFamily(name);
            // recarrega lista do servidor e abre a nova familia
            const me = await FinAuth.me();
            state.user = me.user;
            await reconcileFamiliesFromServer(me.families);
            state.serverFamilies = me.families;
            const created = me.families.find(f => f.id === r.family.id) || r.family;
            await FinDB.openFamily(created.id, { name: created.name, role: created.role });
            state.currentFamily = created;
            await FinDB.seedDefaultsIfEmpty();
            closeSheet('sheet-family');
            renderAll();
            await renderFamiliesScreen();
            toast('Família criada.');
            showScreen('home');
        } catch (e) { toast(e.message || e); }
    }

    // ============== Export local (backup) ==============
    async function exportFamily() {
        try {
            const bytes = FinDB.exportCurrent();
            const fams = state.serverFamilies;
            const cur = await FinDB.getCurrentFamilyId();
            const fam = fams.find(f => f.id === cur);
            const blob = new Blob([bytes], { type: 'application/x-sqlite3' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = (fam ? fam.name : 'finmanager') + '.db';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            toast('Backup local exportado.');
        } catch (e) { toast('Erro: ' + (e.message || e)); }
    }
    function importFamily() {
        toast('Importar .db não disponível — agora as famílias vivem no servidor. Convide-se em outra família ou crie uma nova.');
    }

    // ============== Filtros (lista de transações) ==============
    function openFiltersSheet() {
        const memSel = $('#filter-member');
        memSel.innerHTML = `<option value="">Todos</option>` + FinDB.members.list().map(m => `<option value="${m.id}">${escapeHTML(m.name)}</option>`).join('');
        memSel.value = state.txFilter.memberId || '';
        $('#filter-type').value = state.txFilter.type || 'all';
        $('#filter-from').value = state.txFilter.from || '';
        $('#filter-to').value = state.txFilter.to || '';
        openSheet('sheet-filters');
    }
    function applyFilters() {
        state.txFilter = {
            memberId: $('#filter-member').value,
            type: $('#filter-type').value,
            from: $('#filter-from').value,
            to: $('#filter-to').value,
            categoryId: '',
            categoryName: ''
        };
        $('#tx-list-title').textContent = 'Transações';
        closeSheet('sheet-filters');
        renderTransactions();
    }

    // ============== Tags ==============
    function openTagSheet() {
        $('#tag-input').value = '';
        const sug = $('#tag-suggest');
        sug.innerHTML = '';
        for (const t of FinDB.tags.list()) {
            const c = document.createElement('span');
            c.className = 'chip solid';
            c.textContent = t.name;
            c.addEventListener('click', () => {
                $('#tag-input').value = t.name;
            });
            sug.appendChild(c);
        }
        openSheet('sheet-tag');
    }
    function addTag() {
        const v = ($('#tag-input').value || '').trim();
        if (!v) return;
        if (!state.txForm.tags.includes(v)) state.txForm.tags.push(v);
        closeSheet('sheet-tag');
        renderTxForm();
    }

    // ============== Calculadora ==============
    function openCalculator() {
        const cur = parseFloat(String($('#tx-amount').value || '0').replace(',', '.')) || 0;
        const v = prompt('Calculadora — digite uma expressão (ex.: 10+15*2):', String(cur));
        if (!v) return;
        try {
            const safe = v.replace(/,/g, '.').replace(/[^0-9+\-*/(). ]/g, '');
            // eslint-disable-next-line no-new-func
            const result = Function('"use strict"; return (' + safe + ')')();
            if (Number.isFinite(result)) {
                state.txForm.amount = result;
                $('#tx-amount').value = String(result).replace('.', ',');
            }
        } catch (e) { toast('Expressão inválida.'); }
    }

    // ============== Eventos globais (wiring) ==============
    function wireGlobalEvents() {
        $('#btn-menu').addEventListener('click', openDrawer);
        $$('[data-open-drawer]').forEach(b => b.addEventListener('click', openDrawer));
        $('#drawer-backdrop').addEventListener('click', closeDrawer);
        $('#sheet-backdrop').addEventListener('click', closeAllSheets);

        // drawer nav
        $$('#drawer .drawer-nav button').forEach(b => b.addEventListener('click', async () => {
            const nav = b.dataset.nav;
            closeDrawer();
            switch (nav) {
                case 'home':         showScreen('home'); break;
                case 'accounts':     showScreen('accounts'); renderAccounts(); break;
                case 'cards':        showScreen('cards'); renderCards(); break;
                case 'family-play':  showScreen('family-play'); renderFamilyPlay(); break;
                case 'mascot':       showScreen('mascot'); renderMascot(); break;
                case 'personal-budget': showScreen('personal-budget'); renderPersonalBudget(); break;
                case 'families':     showScreen('families'); await renderFamiliesScreen(); break;
                case 'reports':      showScreen('reports'); break;
                case 'export':
                case 'import':       showScreen('reports'); break;
                case 'sync':
                    toast('Sincronizando...');
                    try {
                        const r = await FinDB.sync.full();
                        renderAll();
                        const failed = [r.pull, r.push].find(x => x && !x.ok && x.reason !== 'busy');
                        toast(failed ? 'Falha na sincronização: ' + (failed.reason || 'erro') : 'Sincronizado.');
                    } catch (e) { toast('Falha na sincronização: ' + (e.message || e)); }
                    break;
                case 'logout': {
                    const ok = await confirmAction('Sair', 'Deseja sair da sua conta? Os dados ficam no servidor — você pode entrar novamente quando quiser.');
                    if (ok) await logoutAndRestart();
                    break;
                }
            }
        }));

        // back button
        $$('[data-back]').forEach(b => b.addEventListener('click', async () => {
            const cur = state.currentScreen;
            if (cur === 'pbudget-form') {
                showScreen('personal-budget');
                renderPersonalBudget();
            } else if (cur === 'member-form') {
                if (state.memberFormReturnTo === 'account-form') {
                    syncAccountMemberSelect();
                    showScreen('account-form');
                } else {
                    showScreen('families');
                    await renderFamiliesScreen();
                }
            } else if (['tx-form','category-form','account-form','card-form'].includes(cur)) {
                const prev = prevScreenForForm(cur);
                showScreen(prev);
                if (prev === 'cards') renderCards();
            } else if (cur === 'categories') {
                showScreen('tx-form'); renderTxForm();
            } else if (cur === 'transfers') {
                showScreen('accounts'); renderAccounts();
            } else if (cur === 'families') {
                showScreen('home');
            } else {
                showScreen('home');
            }
        }));

        // tabs home
        $$('#screen-home .tab').forEach(b => b.addEventListener('click', () => {
            state.homeTab = b.dataset.tab; renderHome();
        }));
        // periods
        $$('#screen-home .period').forEach(b => b.addEventListener('click', () => {
            state.period = b.dataset.period;
            if (state.period === 'custom') {
                $('#period-from').value = state.periodCustom ? state.periodCustom.from : '';
                $('#period-to').value = state.periodCustom ? state.periodCustom.to : '';
                openSheet('sheet-period');
            } else {
                renderHome();
            }
        }));
        $('#period-prev').addEventListener('click', () => shiftPeriod(-1));
        $('#period-next').addEventListener('click', () => shiftPeriod(1));
        $('#btn-period-apply').addEventListener('click', () => {
            const f = $('#period-from').value, t = $('#period-to').value;
            if (!f || !t) { toast('Informe as duas datas.'); return; }
            state.periodCustom = { from: f, to: t };
            closeSheet('sheet-period');
            renderHome();
        });

        // FAB add transaction / transfer (home)
        $('#btn-add-tx').addEventListener('click', () => openTxForm(null));
        $('#btn-add-transfer').addEventListener('click', () => openTransferSheet(null));

        // calendário do formulário de tx
        $('#cal-prev').addEventListener('click', () => {
            state.calView = new Date(state.calView.getFullYear(), state.calView.getMonth() - 1, 1);
            renderCalGrid();
        });
        $('#cal-next').addEventListener('click', () => {
            state.calView = new Date(state.calView.getFullYear(), state.calView.getMonth() + 1, 1);
            renderCalGrid();
        });
        $('#btn-cal-today').addEventListener('click', () => {
            const now = new Date();
            state.txForm.date = isoDate(now);
            closeSheet('sheet-tx-date');
            renderTxForm();
        });

        // home account pill
        $('#btn-account-pill').addEventListener('click', openHomeAccountPicker);
        $('#btn-account-pick-confirm').addEventListener('click', confirmHomeAccountPicker);
        $('#toggle-hide-balance').addEventListener('change', async (e) => {
            state.hideBalance = e.target.checked;
            await FinDB.setAppSetting('hideBalance', state.hideBalance);
            renderHome();
        });
        const themeToggle = $('#toggle-theme');
        if (themeToggle) {
            themeToggle.checked = getTheme() === 'light';
            themeToggle.addEventListener('change', (e) => {
                applyTheme(e.target.checked ? 'light' : 'dark');
            });
        }

        // history button
        $('#btn-history').addEventListener('click', () => {
            state.txFilter = { type: 'all', memberId: '', from: '', to: '', categoryId: '', categoryName: '' };
            $('#tx-list-title').textContent = 'Transações';
            showScreen('transactions'); renderTransactions();
        });

        // ===== TX FORM =====
        $$('#screen-tx-form .tab').forEach(b => b.addEventListener('click', () => {
            state.txForm.type = b.dataset.txTab;
            state.txForm.categoryId = null;
            if (state.txForm.type !== 'expense') {
                state.txForm.creditCardId = null;
                state.txForm.installmentCount = 1;
            }
            renderTxForm();
        }));
        $('#tx-amount').addEventListener('input', (e) => {
            // permite apenas números/vírgula
            const cleaned = e.target.value.replace(/[^0-9,.]/g, '').replace('.', ',');
            if (cleaned !== e.target.value) e.target.value = cleaned;
            state.txForm.amount = parseFloat(cleaned.replace(',', '.')) || 0;
            updateInstallmentsPreview();
        });
        $('#tx-account-select').addEventListener('click', openTxAccountPicker);
        $('#tx-installments').addEventListener('input', updateInstallmentsPreview);
        $('#tx-amount').addEventListener('blur', updateInstallmentsPreview);
        $('#btn-edit-split').addEventListener('click', openSplitSheet);
        $('#tx-split-summary').addEventListener('click', openSplitSheet);
        $$('#split-mode button').forEach(b => b.addEventListener('click', () => {
            state.txForm.splitMode = b.dataset.mode;
            $$('#split-mode button').forEach(x => x.classList.toggle('active', x === b));
            if (state.txForm.splitMode === 'none') {
                state.txForm.splits.forEach(s => s.checked = false);
            } else if (state.txForm.splitMode === 'equal') {
                state.txForm.splits.forEach(s => s.checked = true);
            } else {
                state.txForm.splits.forEach(s => s.checked = true);
                const members = FinDB.members.list();
                const byId = indexBy(members, 'id');
                const n = Math.max(1, state.txForm.splits.length);
                state.txForm.splits.forEach(s => {
                    s.percent = memberDefaultSplitPercent(byId[s.memberId], n);
                });
            }
            renderSplitList();
        }));
        $('#btn-split-confirm').addEventListener('click', () => {
            // valida
            const f = state.txForm;
            if (f.splitMode === 'percent') {
                const sum = f.splits.filter(s => s.checked).reduce((s, x) => s + (Number(x.percent) || 0), 0);
                if (Math.abs(sum - 100) > 0.5) { toast('A soma dos percentuais deve ser 100%.'); return; }
            }
            closeSheet('sheet-split');
            renderTxForm();
        });
        $('#btn-add-tag').addEventListener('click', openTagSheet);
        $('#btn-tag-add').addEventListener('click', addTag);
        $('#tx-comment').addEventListener('input', (e) => {
            state.txForm.comment = e.target.value;
            $('#tx-comment-count').textContent = String(e.target.value.length);
        });
        $('#btn-calc').addEventListener('click', openCalculator);
        $('#btn-tx-save').addEventListener('click', saveTxForm);
        $('#btn-tx-delete').addEventListener('click', async () => {
            if (!state.txForm.id) return;
            const f = state.txForm;
            let deleteGroup = false;
            if (f.installmentGroupId && f.installmentCount > 1) {
                const all = await confirmAction(
                    'Apagar todas as parcelas?',
                    `Esta compra tem ${f.installmentCount} parcelas. Confirme para apagar o grupo inteiro.`
                );
                if (all) {
                    deleteGroup = true;
                } else {
                    const one = await confirmAction('Apagar só esta parcela?', 'As demais parcelas da compra serão mantidas.');
                    if (!one) return;
                }
            } else {
                const ok = await confirmAction('Apagar transação?', 'Esta ação não pode ser desfeita.');
                if (!ok) return;
            }
            await FinDB.tx.remove(f.id, { deleteGroup });
            toast(deleteGroup ? 'Todas as parcelas apagadas.' : 'Apagada.');
            showScreen('home'); renderAll();
        });

        // ===== ACCOUNTS (bancárias) + MEMBROS =====
        $('#btn-add-account').addEventListener('click', () => openBankAccountForm(null));
        $('#btn-history-list').addEventListener('click', () => { showScreen('transfers'); renderTransfers(); });
        $('#btn-new-transfer').addEventListener('click', () => openTransferSheet(null));
        $('#btn-account-save').addEventListener('click', saveBankAccountForm);
        $('#btn-account-delete').addEventListener('click', deleteBankAccount);
        $('#account-member-select').addEventListener('click', openAccountMemberPicker);
        const parentSelect = $('#account-parent-select');
        if (parentSelect) parentSelect.addEventListener('click', openAccountParentPicker);
        $('#btn-account-new-member').addEventListener('click', () => {
            closeSheet('sheet-account-member');
            openMemberForm(null, 'account-form');
        });
        const btnManageMembers = $('#btn-manage-members');
        if (btnManageMembers) btnManageMembers.addEventListener('click', openMembersSheet);
        $('#btn-sheet-new-member').addEventListener('click', () => {
            closeSheet('sheet-members');
            openMemberForm(null, 'families');
        });
        $('#btn-member-save').addEventListener('click', saveMemberForm);
        $('#btn-member-delete').addEventListener('click', deleteMember);
        $$('#member-kind-row .kind-chip').forEach(b => b.addEventListener('click', () => {
            state.memForm.kind = b.dataset.kind;
            syncKindChips();
        }));
        const avatarFile = $('#member-avatar-file');
        const btnAvatarUpload = $('#btn-member-avatar-upload');
        const btnAvatarFunko = $('#btn-member-avatar-funko');
        const btnAvatarClear = $('#btn-member-avatar-clear');
        if (btnAvatarUpload && avatarFile) {
            btnAvatarUpload.addEventListener('click', () => avatarFile.click());
            avatarFile.addEventListener('change', async () => {
                const file = avatarFile.files && avatarFile.files[0];
                avatarFile.value = '';
                if (!file) return;
                try {
                    state.memForm.avatar = await compressImageFile(file, 192);
                    syncMemberAvatarPreview();
                    toast('Foto adicionada.');
                } catch (e) {
                    toast(e.message || 'Falha ao processar imagem.');
                }
            });
        }
        if (btnAvatarFunko) btnAvatarFunko.addEventListener('click', openFunkoBuilder);
        if (btnAvatarClear) {
            btnAvatarClear.addEventListener('click', () => {
                state.memForm.avatar = null;
                syncMemberAvatarPreview();
            });
        }
        const funkoOptions = $('#funko-options');
        if (funkoOptions) {
            funkoOptions.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-funko-field]');
                if (!btn || !state.funkoForm) return;
                if (btn.dataset.funkoLocked) {
                    toast('Compre este item na lojinha do FinQuest para liberar.');
                    return;
                }
                const field = btn.dataset.funkoField;
                let value = btn.dataset.funkoValue;
                if (field === 'skin') value = Number(value);
                state.funkoForm[field] = value;
                renderFunkoPreview();
                renderFunkoOptions();
            });
        }
        const btnFunkoSave = $('#btn-funko-save');
        if (btnFunkoSave) btnFunkoSave.addEventListener('click', applyFunkoSelection);
        const btnLinkMe = $('#btn-member-link-me');
        if (btnLinkMe) btnLinkMe.addEventListener('click', async () => {
            const id = state.memForm.id;
            if (!id) return;
            await claimMember(id);
            await refreshMemberLinks();
            applyMemberOwnership();
        });
        const drawerAv = $('#drawer-avatar');
        if (drawerAv) {
            drawerAv.addEventListener('click', async () => {
                closeDrawer();
                // sempre o avatar do PROPRIO usuario (nunca o de outro membro)
                let me = getMyMember();
                if (!me) me = await autoLinkMyMember();
                if (me) { renderAll(); openMemberForm(me.id, 'families'); return; }
                const free = FinDB.members.list().filter(m => !state.memberLinks[m.id]);
                if (!free.length) {
                    // nenhum perfil livre: cria um perfil proprio e vincula ao salvar
                    openMemberForm(null, 'families', { claim: true });
                    const nm = $('#member-name');
                    if (nm && state.user && !nm.value) {
                        nm.value = state.user.displayName || (state.user.email || '').split('@')[0] || '';
                    }
                    toast('Crie o seu perfil e avatar.');
                } else {
                    openMembersSheet();
                    toast('Toque no seu perfil e use "Este sou eu".');
                }
            });
        }
        const openPlay = () => { showScreen('family-play'); renderFamilyPlay(); };
        const hudBtn = $('#btn-open-family-play');
        if (hudBtn) hudBtn.addEventListener('click', openPlay);
        $$('#play-tabs .play-tab').forEach(b => b.addEventListener('click', () => {
            state.playTab = b.dataset.playTab;
            renderFamilyPlay();
        }));
        const rewardMember = $('#play-reward-member');
        if (rewardMember) rewardMember.addEventListener('change', () => {
            state.playRewardMemberId = rewardMember.value;
            renderPlayRewards();
        });
        const btnMission = $('#btn-mission-create');
        if (btnMission) btnMission.addEventListener('click', openMissionCreate);
        const btnMissionSave = $('#btn-mission-save');
        if (btnMissionSave) btnMissionSave.addEventListener('click', saveMissionCreate);
        const btnGoal = $('#btn-goal-create');
        if (btnGoal) btnGoal.addEventListener('click', openGoalCreate);
        const btnGoalSave = $('#btn-goal-save');
        if (btnGoalSave) btnGoalSave.addEventListener('click', saveGoalCreate);
        wirePersonalBudgetEvents();
        const btnGoalContrib = $('#btn-goal-contrib-save');
        if (btnGoalContrib) btnGoalContrib.addEventListener('click', saveGoalContribute);
        $('#btn-transfer-save').addEventListener('click', saveTransfer);
        $('#btn-transfer-delete').addEventListener('click', deleteTransfer);

        // ===== CARDS =====
        $('#btn-add-card').addEventListener('click', () => openCardForm(null));
        $('#btn-card-save').addEventListener('click', saveCardForm);
        $('#btn-card-delete').addEventListener('click', deleteCardForm);

        // ===== CATEGORIES =====
        $$('#screen-categories .tab').forEach(b => b.addEventListener('click', () => {
            state.catTab = b.dataset.catTab; renderCategoriesScreen();
        }));
        $('#btn-add-category').addEventListener('click', () => {
            state.catForm = { id: null, name: '', type: state.catTab, icon: 'help', color: '#78d68c', budget: null };
            openCategoryForm();
        });
        $$('input[name="cat-type"]').forEach(r => r.addEventListener('change', () => {
            state.catForm.type = r.value;
            $('#cat-budget-label').textContent = r.value === 'income' ? 'Renda planejada' : 'Despesa planejada';
        }));
        $('#btn-category-save').addEventListener('click', saveCategoryForm);
        $('#btn-category-delete').addEventListener('click', deleteCategoryForm);

        // ===== TX LIST =====
        $('#btn-tx-filter').addEventListener('click', openFiltersSheet);
        $('#btn-filter-apply').addEventListener('click', applyFilters);
        $('#btn-filter-clear').addEventListener('click', () => {
            $('#filter-member').value = '';
            $('#filter-type').value = 'all';
            $('#filter-from').value = '';
            $('#filter-to').value = '';
        });

        // ===== FAMILIES =====
        $('#btn-add-family').addEventListener('click', openFamilyCreateSheet);
        $('#btn-family-save').addEventListener('click', saveFamily);

        // ===== REPORTS & DATA =====
        $('#btn-export-db').addEventListener('click', () => { exportFamily(); });
        $('#btn-import-db').addEventListener('click', () => { importFamily(); });

        // Ponte para o modulo de relatorios (reports.js): graficos, PDF, Excel e importacao
        window.FinUI = {
            toast, openSheet, closeSheet, renderAll, fmtBRL, isoDate, parseISO, escapeHTML,
            colors: COLORS,
            myMemberId: () => (state.currentFamily && state.currentFamily.member_id) || null,
            familyName: () => (state.currentFamily && state.currentFamily.name) || 'FIN',
            userName: () => (state.user && (state.user.displayName || state.user.email)) || ''
        };

        // close-sheet buttons
        $$('[data-close-sheet]').forEach(b => b.addEventListener('click', () => closeSheet(b.dataset.closeSheet)));
    }

    function prevScreenForForm(cur) {
        if (cur === 'tx-form')       return 'home';
        if (cur === 'category-form') return 'categories';
        if (cur === 'account-form')  return 'accounts';
        if (cur === 'card-form')     return 'cards';
        return 'home';
    }

    // boot
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
