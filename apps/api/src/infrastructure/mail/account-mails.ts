import type { AppLocale } from '@homes/shared';
import type { AccountMail } from '../../common/auth/account-mailer';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

type Content = { subject: string; body: string; button: string; note: string };

const CONTENT: Record<AppLocale, Record<AccountMail, Content>> = {
  en: {
    verifyEmail: {
      subject: 'Confirm your email',
      body: 'Confirm this email address to finish setting up your account.',
      button: 'Confirm email',
      note: 'The link works for 24 hours. If you did not create this account, do not open the link.',
    },
    resetPassword: {
      subject: 'Reset your password',
      body: 'Someone asked to reset the password for this account. Choose a new one here.',
      button: 'Choose a new password',
      note: 'The link works once, for 1 hour. If you did not ask for this, ignore this email and your password stays the same.',
    },
    accountExists: {
      subject: 'You already have an account',
      body: 'Someone tried to sign up with this email, but it already has an account. If that was you and you cannot log in, reset your password.',
      button: 'Reset password',
      note: 'If this was not you, ignore this email. Nothing has changed.',
    },
    noAccount: {
      subject: 'There is no account for this email',
      body: 'Someone tried to log in with this email, but it has no account yet. If that was you, sign up here, or log in with the email you used before.',
      button: 'Sign up',
      note: 'If this was not you, ignore this email.',
    },
    mfaRemoved: {
      subject: 'Two-step login was removed from your account',
      body: 'Your brokerage removed two-step login from your account and logged you out on every device. Log in with your password, then set it up again with your phone.',
      button: 'Log in',
      note: 'If you did not ask for this, reset your password now and tell your brokerage.',
    },
    passkeyAdded: {
      subject: 'A passkey was added to your account',
      body: 'Someone added a passkey to your account. It lets them log in with a fingerprint, face or device PIN instead of your password.',
      button: 'See your passkeys',
      note: 'If this was you, there is nothing to do. If it was not, remove the passkey and reset your password now.',
    },
    passwordChanged: {
      subject: 'Your password was changed',
      body: 'The password of your account was changed, and every other device was logged out.',
      button: 'Reset password',
      note: 'If this was you, there is nothing to do. If it was not, reset your password now.',
    },
  },
  es: {
    verifyEmail: {
      subject: 'Confirma tu correo',
      body: 'Confirma esta dirección de correo para terminar de crear tu cuenta.',
      button: 'Confirmar correo',
      note: 'El enlace funciona durante 24 horas. Si no creaste esta cuenta, no abras el enlace.',
    },
    resetPassword: {
      subject: 'Restablece tu contraseña',
      body: 'Alguien pidió restablecer la contraseña de esta cuenta. Elige una nueva aquí.',
      button: 'Elegir una contraseña nueva',
      note: 'El enlace funciona una sola vez, durante 1 hora. Si no lo pediste, ignora este correo y tu contraseña no cambiará.',
    },
    accountExists: {
      subject: 'Ya tienes una cuenta',
      body: 'Alguien intentó registrarse con este correo, pero ya tiene una cuenta. Si fuiste tú y no puedes entrar, restablece tu contraseña.',
      button: 'Restablecer contraseña',
      note: 'Si no fuiste tú, ignora este correo. No ha cambiado nada.',
    },
    noAccount: {
      subject: 'No hay una cuenta con este correo',
      body: 'Alguien intentó entrar con este correo, pero todavía no tiene cuenta. Si fuiste tú, crea una aquí o entra con el correo que usaste antes.',
      button: 'Crear cuenta',
      note: 'Si no fuiste tú, ignora este correo.',
    },
    mfaRemoved: {
      subject: 'Se quitó el acceso en dos pasos de tu cuenta',
      body: 'Tu agencia quitó el acceso en dos pasos de tu cuenta y cerró tu sesión en todos los dispositivos. Inicia sesión con tu contraseña y vuelve a configurarlo con tu teléfono.',
      button: 'Iniciar sesión',
      note: 'Si no lo pediste, restablece tu contraseña ahora y avisa a tu agencia.',
    },
    passkeyAdded: {
      subject: 'Se agregó una llave de acceso a tu cuenta',
      body: 'Alguien agregó una llave de acceso a tu cuenta. Permite entrar con la huella, la cara o el PIN del dispositivo en lugar de la contraseña.',
      button: 'Ver tus llaves de acceso',
      note: 'Si fuiste tú, no tienes que hacer nada. Si no, quita la llave de acceso y restablece tu contraseña ahora.',
    },
    passwordChanged: {
      subject: 'Se cambió tu contraseña',
      body: 'Se cambió la contraseña de tu cuenta y se cerró la sesión en los demás dispositivos.',
      button: 'Restablecer contraseña',
      note: 'Si fuiste tú, no tienes que hacer nada. Si no, restablece tu contraseña ahora.',
    },
  },
  zh: {
    verifyEmail: {
      subject: '确认你的电子邮箱',
      body: '请确认此电子邮箱地址，以完成账户设置。',
      button: '确认电子邮箱',
      note: '链接 24 小时内有效。如果你没有创建此账户，请不要打开链接。',
    },
    resetPassword: {
      subject: '重置你的密码',
      body: '有人请求重置此账户的密码。请在这里设置新密码。',
      button: '设置新密码',
      note: '链接只能使用一次，1 小时内有效。如果不是你本人请求，请忽略此邮件，你的密码不会改变。',
    },
    accountExists: {
      subject: '你已有账户',
      body: '有人尝试用此电子邮箱注册，但它已有账户。如果是你本人并且无法登录，请重置密码。',
      button: '重置密码',
      note: '如果不是你本人，请忽略此邮件。没有任何更改。',
    },
    noAccount: {
      subject: '此电子邮箱没有账户',
      body: '有人尝试用此电子邮箱登录，但它还没有账户。如果是你本人，请在这里注册，或使用以前用过的电子邮箱登录。',
      button: '注册',
      note: '如果不是你本人，请忽略此邮件。',
    },
    mfaRemoved: {
      subject: '你账户的两步登录已被移除',
      body: '你的经纪公司移除了你账户的两步登录，并让所有设备退出登录。请用密码登录，然后用手机重新设置。',
      button: '登录',
      note: '如果不是你要求的，请立即重置密码并告知你的经纪公司。',
    },
    passkeyAdded: {
      subject: '你的账户添加了通行密钥',
      body: '有人为你的账户添加了通行密钥。它可以用指纹、面容或设备 PIN 码代替密码登录。',
      button: '查看你的通行密钥',
      note: '如果是你本人，无需任何操作。如果不是，请立即删除该通行密钥并重置密码。',
    },
    passwordChanged: {
      subject: '你的密码已更改',
      body: '你账户的密码已更改，其他所有设备都已退出登录。',
      button: '重置密码',
      note: '如果是你本人，无需任何操作。如果不是，请立即重置密码。',
    },
  },
  tl: {
    verifyEmail: {
      subject: 'Kumpirmahin ang email mo',
      body: 'Kumpirmahin ang email address na ito para matapos ang pag-set up ng account mo.',
      button: 'Kumpirmahin ang email',
      note: 'Gagana ang link nang 24 na oras. Kung hindi ikaw ang gumawa ng account na ito, huwag buksan ang link.',
    },
    resetPassword: {
      subject: 'I-reset ang password mo',
      body: 'May humiling na i-reset ang password ng account na ito. Pumili ng bago rito.',
      button: 'Pumili ng bagong password',
      note: 'Isang beses lang gagana ang link, sa loob ng 1 oras. Kung hindi mo ito hiniling, huwag pansinin ang email na ito at hindi magbabago ang password mo.',
    },
    accountExists: {
      subject: 'May account ka na',
      body: 'May sumubok mag-sign up gamit ang email na ito, pero may account na ito. Kung ikaw iyon at hindi ka makapag-log in, i-reset ang password mo.',
      button: 'I-reset ang password',
      note: 'Kung hindi ikaw ito, huwag pansinin ang email na ito. Walang nabago.',
    },
    noAccount: {
      subject: 'Walang account ang email na ito',
      body: 'May sumubok mag-log in gamit ang email na ito, pero wala pa itong account. Kung ikaw iyon, mag-sign up dito, o mag-log in gamit ang email na ginamit mo dati.',
      button: 'Mag-sign up',
      note: 'Kung hindi ikaw ito, huwag pansinin ang email na ito.',
    },
    mfaRemoved: {
      subject: 'Inalis ang two-step login sa account mo',
      body: 'Inalis ng brokerage mo ang two-step login sa account mo at ni-log out ka sa lahat ng device. Mag-log in gamit ang password mo, tapos i-set up ulit ito sa telepono mo.',
      button: 'Mag-log in',
      note: 'Kung hindi mo ito hiniling, i-reset agad ang password mo at sabihin sa brokerage mo.',
    },
    passkeyAdded: {
      subject: 'May idinagdag na passkey sa account mo',
      body: 'May nagdagdag ng passkey sa account mo. Puwede itong gamitin para mag-log in gamit ang fingerprint, mukha o PIN ng device sa halip na password.',
      button: 'Tingnan ang mga passkey mo',
      note: 'Kung ikaw ito, wala kang kailangang gawin. Kung hindi, alisin ang passkey at i-reset agad ang password mo.',
    },
    passwordChanged: {
      subject: 'Napalitan ang password mo',
      body: 'Napalitan ang password ng account mo, at na-log out ang lahat ng ibang device.',
      button: 'I-reset ang password',
      note: 'Kung ikaw ito, wala kang kailangang gawin. Kung hindi, i-reset agad ang password mo.',
    },
  },
  vi: {
    verifyEmail: {
      subject: 'Xác nhận email của bạn',
      body: 'Hãy xác nhận địa chỉ email này để hoàn tất tạo tài khoản.',
      button: 'Xác nhận email',
      note: 'Link dùng được trong 24 giờ. Nếu bạn không tạo tài khoản này, đừng mở link.',
    },
    resetPassword: {
      subject: 'Đặt lại mật khẩu',
      body: 'Có người yêu cầu đặt lại mật khẩu của tài khoản này. Hãy chọn mật khẩu mới tại đây.',
      button: 'Chọn mật khẩu mới',
      note: 'Link chỉ dùng được một lần, trong 1 giờ. Nếu bạn không yêu cầu, hãy bỏ qua email này, mật khẩu của bạn không thay đổi.',
    },
    accountExists: {
      subject: 'Bạn đã có tài khoản',
      body: 'Có người thử đăng ký bằng email này, nhưng email đã có tài khoản. Nếu đó là bạn và bạn không đăng nhập được, hãy đặt lại mật khẩu.',
      button: 'Đặt lại mật khẩu',
      note: 'Nếu không phải bạn, hãy bỏ qua email này. Không có gì thay đổi.',
    },
    noAccount: {
      subject: 'Email này chưa có tài khoản',
      body: 'Có người thử đăng nhập bằng email này, nhưng email chưa có tài khoản. Nếu đó là bạn, hãy đăng ký tại đây hoặc đăng nhập bằng email bạn đã dùng trước đây.',
      button: 'Đăng ký',
      note: 'Nếu không phải bạn, hãy bỏ qua email này.',
    },
    mfaRemoved: {
      subject: 'Đăng nhập hai bước đã bị gỡ khỏi tài khoản',
      body: 'Công ty của bạn đã gỡ đăng nhập hai bước khỏi tài khoản và đăng xuất bạn trên mọi thiết bị. Hãy đăng nhập bằng mật khẩu rồi cài đặt lại bằng điện thoại.',
      button: 'Đăng nhập',
      note: 'Nếu bạn không yêu cầu, hãy đặt lại mật khẩu ngay và báo cho công ty.',
    },
    passkeyAdded: {
      subject: 'Tài khoản của bạn có thêm passkey',
      body: 'Có người đã thêm passkey vào tài khoản của bạn. Passkey cho phép đăng nhập bằng vân tay, khuôn mặt hoặc mã PIN của thiết bị thay cho mật khẩu.',
      button: 'Xem passkey của bạn',
      note: 'Nếu là bạn thì không cần làm gì. Nếu không phải, hãy xóa passkey đó và đặt lại mật khẩu ngay.',
    },
    passwordChanged: {
      subject: 'Mật khẩu của bạn đã được đổi',
      body: 'Mật khẩu tài khoản của bạn đã được đổi và mọi thiết bị khác đã bị đăng xuất.',
      button: 'Đặt lại mật khẩu',
      note: 'Nếu là bạn thì không cần làm gì. Nếu không phải, hãy đặt lại mật khẩu ngay.',
    },
  },
  ar: {
    verifyEmail: {
      subject: 'أكد بريدك الإلكتروني',
      body: 'أكد عنوان البريد هذا لإكمال إعداد حسابك.',
      button: 'تأكيد البريد الإلكتروني',
      note: 'يعمل الرابط لمدة 24 ساعة. إذا لم تنشئ هذا الحساب فلا تفتح الرابط.',
    },
    resetPassword: {
      subject: 'إعادة تعيين كلمة المرور',
      body: 'طلب شخص إعادة تعيين كلمة المرور لهذا الحساب. اختر كلمة مرور جديدة هنا.',
      button: 'اختيار كلمة مرور جديدة',
      note: 'يعمل الرابط مرة واحدة خلال ساعة واحدة. إذا لم تطلب ذلك فتجاهل هذه الرسالة وستبقى كلمة المرور كما هي.',
    },
    accountExists: {
      subject: 'لديك حساب بالفعل',
      body: 'حاول شخص التسجيل بهذا البريد، لكن له حساباً بالفعل. إذا كنت أنت ولا يمكنك الدخول، فأعد تعيين كلمة المرور.',
      button: 'إعادة تعيين كلمة المرور',
      note: 'إذا لم تكن أنت فتجاهل هذه الرسالة. لم يتغير شيء.',
    },
    noAccount: {
      subject: 'لا يوجد حساب لهذا البريد',
      body: 'حاول شخص الدخول بهذا البريد، لكن ليس له حساب بعد. إذا كنت أنت فأنشئ حساباً هنا، أو سجّل الدخول بالبريد الذي استخدمته سابقاً.',
      button: 'إنشاء حساب',
      note: 'إذا لم تكن أنت فتجاهل هذه الرسالة.',
    },
    mfaRemoved: {
      subject: 'أُزيل الدخول بخطوتين من حسابك',
      body: 'أزالت شركة الوساطة الدخول بخطوتين من حسابك وسجّلت خروجك من كل الأجهزة. سجّل الدخول بكلمة المرور ثم أعد إعداده بهاتفك.',
      button: 'تسجيل الدخول',
      note: 'إذا لم تطلب ذلك فأعد تعيين كلمة المرور الآن وأبلغ شركتك.',
    },
    passkeyAdded: {
      subject: 'أُضيف مفتاح مرور إلى حسابك',
      body: 'أضاف شخص مفتاح مرور إلى حسابك. يتيح الدخول بالبصمة أو الوجه أو رمز PIN للجهاز بدلاً من كلمة المرور.',
      button: 'عرض مفاتيح المرور',
      note: 'إذا كنت أنت فلا داعي لفعل شيء. وإلا فأزل مفتاح المرور وأعد تعيين كلمة المرور الآن.',
    },
    passwordChanged: {
      subject: 'تم تغيير كلمة المرور',
      body: 'تم تغيير كلمة مرور حسابك، وسُجّل الخروج من كل الأجهزة الأخرى.',
      button: 'إعادة تعيين كلمة المرور',
      note: 'إذا كنت أنت فلا داعي لفعل شيء. وإلا فأعد تعيين كلمة المرور الآن.',
    },
  },
  fr: {
    verifyEmail: {
      subject: 'Confirmez votre e-mail',
      body: 'Confirmez cette adresse e-mail pour terminer la création de votre compte.',
      button: 'Confirmer l’e-mail',
      note: 'Le lien est valable 24 heures. Si vous n’avez pas créé ce compte, n’ouvrez pas le lien.',
    },
    resetPassword: {
      subject: 'Réinitialisez votre mot de passe',
      body: 'Quelqu’un a demandé à réinitialiser le mot de passe de ce compte. Choisissez-en un nouveau ici.',
      button: 'Choisir un nouveau mot de passe',
      note: 'Le lien fonctionne une seule fois, pendant 1 heure. Si vous n’avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.',
    },
    accountExists: {
      subject: 'Vous avez déjà un compte',
      body: 'Quelqu’un a essayé de s’inscrire avec cet e-mail, mais il a déjà un compte. Si c’était vous et que vous ne pouvez pas vous connecter, réinitialisez votre mot de passe.',
      button: 'Réinitialiser le mot de passe',
      note: 'Si ce n’était pas vous, ignorez cet e-mail. Rien n’a changé.',
    },
    noAccount: {
      subject: 'Aucun compte pour cet e-mail',
      body: 'Quelqu’un a essayé de se connecter avec cet e-mail, mais il n’a pas encore de compte. Si c’était vous, inscrivez-vous ici ou connectez-vous avec l’e-mail utilisé auparavant.',
      button: 'S’inscrire',
      note: 'Si ce n’était pas vous, ignorez cet e-mail.',
    },
    mfaRemoved: {
      subject: 'La connexion en deux étapes a été retirée de votre compte',
      body: 'Votre agence a retiré la connexion en deux étapes de votre compte et vous a déconnecté de tous vos appareils. Connectez-vous avec votre mot de passe, puis configurez-la de nouveau avec votre téléphone.',
      button: 'Se connecter',
      note: 'Si vous n’avez rien demandé, réinitialisez votre mot de passe maintenant et prévenez votre agence.',
    },
    passkeyAdded: {
      subject: 'Une clé d’accès a été ajoutée à votre compte',
      body: 'Quelqu’un a ajouté une clé d’accès à votre compte. Elle permet de se connecter avec une empreinte, un visage ou le code de l’appareil au lieu de votre mot de passe.',
      button: 'Voir vos clés d’accès',
      note: 'Si c’était vous, vous n’avez rien à faire. Sinon, retirez la clé d’accès et réinitialisez votre mot de passe maintenant.',
    },
    passwordChanged: {
      subject: 'Votre mot de passe a été modifié',
      body: 'Le mot de passe de votre compte a été modifié et tous les autres appareils ont été déconnectés.',
      button: 'Réinitialiser le mot de passe',
      note: 'Si c’était vous, vous n’avez rien à faire. Sinon, réinitialisez votre mot de passe maintenant.',
    },
  },
  ko: {
    verifyEmail: {
      subject: '이메일을 확인해 주세요',
      body: '계정 만들기를 마치려면 이 이메일 주소를 확인하세요.',
      button: '이메일 확인하기',
      note: '링크는 24시간 동안 유효합니다. 직접 만든 계정이 아니라면 링크를 열지 마세요.',
    },
    resetPassword: {
      subject: '비밀번호 재설정',
      body: '이 계정의 비밀번호 재설정 요청이 있었습니다. 여기에서 새 비밀번호를 정하세요.',
      button: '새 비밀번호 정하기',
      note: '링크는 1시간 동안 한 번만 사용할 수 있습니다. 요청하지 않았다면 이 이메일을 무시하세요. 비밀번호는 그대로 유지됩니다.',
    },
    accountExists: {
      subject: '이미 계정이 있습니다',
      body: '이 이메일로 가입하려는 시도가 있었지만 이미 계정이 있습니다. 본인이고 로그인할 수 없다면 비밀번호를 재설정하세요.',
      button: '비밀번호 재설정',
      note: '본인이 아니라면 이 이메일을 무시하세요. 변경된 내용은 없습니다.',
    },
    noAccount: {
      subject: '이 이메일로 만든 계정이 없습니다',
      body: '이 이메일로 로그인하려는 시도가 있었지만 아직 계정이 없습니다. 본인이라면 여기에서 가입하거나 이전에 사용한 이메일로 로그인하세요.',
      button: '가입하기',
      note: '본인이 아니라면 이 이메일을 무시하세요.',
    },
    mfaRemoved: {
      subject: '계정의 2단계 로그인이 해제되었습니다',
      body: '중개회사가 계정의 2단계 로그인을 해제하고 모든 기기에서 로그아웃했습니다. 비밀번호로 로그인한 뒤 휴대전화로 다시 설정하세요.',
      button: '로그인',
      note: '요청하지 않았다면 지금 비밀번호를 재설정하고 중개회사에 알리세요.',
    },
    passkeyAdded: {
      subject: '계정에 패스키가 추가되었습니다',
      body: '누군가 계정에 패스키를 추가했습니다. 비밀번호 대신 지문, 얼굴 또는 기기 PIN으로 로그인할 수 있습니다.',
      button: '내 패스키 보기',
      note: '본인이라면 아무것도 하지 않아도 됩니다. 아니라면 지금 패스키를 삭제하고 비밀번호를 재설정하세요.',
    },
    passwordChanged: {
      subject: '비밀번호가 변경되었습니다',
      body: '계정의 비밀번호가 변경되었고 다른 모든 기기에서 로그아웃되었습니다.',
      button: '비밀번호 재설정',
      note: '본인이라면 아무것도 하지 않아도 됩니다. 아니라면 지금 비밀번호를 재설정하세요.',
    },
  },
};

const LOGIN_CODE: Record<AppLocale, Omit<Content, 'button'>> = {
  en: {
    subject: 'Your login code',
    body: 'Enter this code to log in:',
    note: 'The code works once, for 10 minutes. We never ask for it by phone or message. If you did not try to log in, ignore this email.',
  },
  es: {
    subject: 'Tu código de acceso',
    body: 'Escribe este código para iniciar sesión:',
    note: 'El código funciona una sola vez, durante 10 minutos. Nunca lo pedimos por teléfono ni por mensaje. Si no intentaste entrar, ignora este correo.',
  },
  zh: {
    subject: '你的登录验证码',
    body: '请输入此验证码登录：',
    note: '验证码只能使用一次，10 分钟内有效。我们绝不会通过电话或短信索要验证码。如果你没有尝试登录，请忽略此邮件。',
  },
  tl: {
    subject: 'Ang login code mo',
    body: 'Ilagay ang code na ito para mag-log in:',
    note: 'Isang beses lang gagana ang code, sa loob ng 10 minuto. Hindi namin ito kailanman hinihingi sa telepono o mensahe. Kung hindi ka sumubok mag-log in, huwag pansinin ang email na ito.',
  },
  vi: {
    subject: 'Mã đăng nhập của bạn',
    body: 'Nhập mã này để đăng nhập:',
    note: 'Mã chỉ dùng được một lần, trong 10 phút. Chúng tôi không bao giờ hỏi mã qua điện thoại hay tin nhắn. Nếu bạn không đăng nhập, hãy bỏ qua email này.',
  },
  ar: {
    subject: 'رمز الدخول الخاص بك',
    body: 'أدخل هذا الرمز لتسجيل الدخول:',
    note: 'يعمل الرمز مرة واحدة خلال 10 دقائق. لا نطلبه أبداً بالهاتف أو الرسائل. إذا لم تحاول الدخول فتجاهل هذه الرسالة.',
  },
  fr: {
    subject: 'Votre code de connexion',
    body: 'Entrez ce code pour vous connecter :',
    note: 'Le code fonctionne une seule fois, pendant 10 minutes. Nous ne le demandons jamais par téléphone ni par message. Si vous n’avez pas essayé de vous connecter, ignorez cet e-mail.',
  },
  ko: {
    subject: '로그인 코드',
    body: '로그인하려면 이 코드를 입력하세요:',
    note: '코드는 10분 동안 한 번만 사용할 수 있습니다. 전화나 메시지로 코드를 묻지 않습니다. 로그인하지 않았다면 이 이메일을 무시하세요.',
  },
};

/** Không đưa mã lên tiêu đề: tiêu đề hiện cả khi điện thoại đang khoá. */
export function loginCodeMail(to: string, locale: AppLocale, code: string): Mail {
  const { subject, body, note } = LOGIN_CODE[locale];
  return {
    to,
    subject,
    text: `${body}\n\n${code}\n\n${note}\n`,
    html: mailHtml(
      locale,
      `<p>${body}</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>${note}</p>`,
    ),
  };
}

export const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Không đưa tên hay dữ liệu do người dùng nhập vào mail: ai cũng đăng ký được bằng email người khác. */
export function accountMail(kind: AccountMail, to: string, locale: AppLocale, url: string): Mail {
  const { subject, body, button, note } = CONTENT[locale][kind];
  return {
    to,
    subject,
    text: `${body}\n\n${button}: ${url}\n\n${note}\n`,
    html: mailHtml(
      locale,
      `<p>${body}</p><p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p>`,
    ),
  };
}
