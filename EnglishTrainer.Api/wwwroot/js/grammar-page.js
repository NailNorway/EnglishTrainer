/*
 * Озвучка примеров на публичной странице грамматики.
 *
 * Кнопки отрисованы скрытыми: если браузер не умеет синтезировать речь,
 * они так и остаются невидимыми, а страница полностью работает без звука.
 * Голос и его выбор общие с тренажёром — модуль speech.js тот же.
 */

import { canSpeak, initSpeech, speak } from './speech.js';

initSpeech();

if (canSpeak()) {
    document.querySelectorAll('.grammar-say[data-say]').forEach((button) => {
        button.hidden = false;
        button.addEventListener('click', () => {
            speak(button.dataset.say, 0.9);
        });
    });
}
